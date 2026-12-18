"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.listTransactions = exports.requestBookingPayout = exports.handlePaystackWebhook = exports.verifySecuredPayment = exports.initializeSecuredPayment = exports.confirmDirectPayment = exports.declareDirectPayment = exports.getPaymentConfigurationStatus = void 0;
const crypto_1 = __importDefault(require("crypto"));
const axios_1 = __importDefault(require("axios"));
const mongoose_1 = __importDefault(require("mongoose"));
const bookingModel_1 = __importDefault(require("../model/bookingModel"));
const paymentTransactionModel_1 = __importDefault(require("../model/paymentTransactionModel"));
const providerProfileModel_1 = __importDefault(require("../model/providerProfileModel"));
const mainError_1 = require("../../error/mainError");
const enums_1 = require("../../utils/enums");
const helperFunctions_1 = require("../../utils/helperFunctions");
const notificationService_1 = require("../../utils/notificationService");
const isPaystackConfigured = () => { var _a; return Boolean((_a = process.env.PAYSTACK_SECRET_KEY) === null || _a === void 0 ? void 0 : _a.trim()); };
const getPaymentConfigurationStatus = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Payment provider readiness retrieved",
            data: {
                directPaymentEnabled: true,
                securedPaymentProvider: "none",
                securedPaymentConfigured: false,
                currency: "NGN",
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.getPaymentConfigurationStatus = getPaymentConfigurationStatus;
// -------------------- OPTION A: DIRECT PAYMENT --------------------
const declareDirectPayment = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const { bookingId } = req.params;
        const { amount, notes, idempotencyKey } = req.body;
        const booking = yield bookingModel_1.default.findById(bookingId).populate({
            path: "providerId",
            select: "userId businessName",
        });
        if (!booking) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Booking not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        if (String(booking.customerId) !== ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId)) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "Only the booking customer can declare a direct payment",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        if (booking.paymentMethod !== enums_1.PaymentMethod.DIRECT) {
            return next(new mainError_1.mainError({
                name: "Invalid Payment Method",
                message: "This booking uses Pixora-Secured payment, not Direct payment",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if ([
            enums_1.BookingStatus.PENDING,
            enums_1.BookingStatus.CANCELLED,
            enums_1.BookingStatus.REJECTED,
        ].includes(booking.bookingStatus)) {
            return next(new mainError_1.mainError({
                name: "Invalid Booking State",
                message: "Direct payment can only be declared after the provider accepts the booking",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const declaredMajor = amount !== undefined
            ? Number(amount)
            : (0, helperFunctions_1.toMajorUnits)(booking.outstandingAmountMinor);
        const declaredMinor = (0, helperFunctions_1.toMinorUnits)(declaredMajor);
        if (declaredMinor <= 0) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Payment amount must be greater than zero",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const pendingDeclarations = yield paymentTransactionModel_1.default.aggregate([
            {
                $match: {
                    bookingId: booking._id,
                    type: enums_1.TransactionType.DIRECT_DECLARED,
                    status: enums_1.TransactionStatus.PENDING,
                },
            },
            { $group: { _id: null, amountMinor: { $sum: "$amountMinor" } } },
        ]);
        const pendingAmountMinor = ((_b = pendingDeclarations[0]) === null || _b === void 0 ? void 0 : _b.amountMinor) || 0;
        if (declaredMinor + pendingAmountMinor > booking.outstandingAmountMinor) {
            return next(new mainError_1.mainError({
                name: "Payment Amount Exceeded",
                message: "Declared payments cannot exceed the booking's outstanding balance",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (idempotencyKey) {
            const existingTx = yield paymentTransactionModel_1.default
                .findOne({ idempotencyKey: String(idempotencyKey) })
                .lean();
            if (existingTx) {
                if (String(existingTx.bookingId) !== String(booking._id) ||
                    String(existingTx.customerId) !== String(booking.customerId) ||
                    existingTx.type !== enums_1.TransactionType.DIRECT_DECLARED) {
                    return next(new mainError_1.mainError({
                        name: "Idempotency Key Conflict",
                        message: "This idempotency key is already used by another transaction",
                        status: enums_1.Http.Conflict,
                        success: false,
                    }));
                }
                return void res.status(enums_1.Http.Ok).json({
                    success: true,
                    status: enums_1.Http.Ok,
                    message: "Direct payment declaration already recorded",
                    data: { booking, transaction: existingTx },
                });
            }
        }
        const tx = yield paymentTransactionModel_1.default.create({
            bookingId: booking._id,
            bookingReference: booking.bookingReference,
            customerId: booking.customerId,
            providerId: booking.providerId._id,
            paymentMethod: enums_1.PaymentMethod.DIRECT,
            type: enums_1.TransactionType.DIRECT_DECLARED,
            status: enums_1.TransactionStatus.PENDING,
            currency: booking.currency,
            amountMinor: declaredMinor,
            serviceAmountMinor: declaredMinor,
            customerFeeMinor: 0,
            providerCommissionMinor: 0,
            idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
            declaredBy: new mongoose_1.default.Types.ObjectId((_c = req.user) === null || _c === void 0 ? void 0 : _c.userId),
            notes: notes
                ? String(notes).trim()
                : "Direct payment declared by customer",
        });
        booking.paymentStatus = enums_1.PaymentStatus.AWAITING_CONFIRMATION;
        yield booking.save();
        const providerUserId = String(booking.providerId.userId);
        yield (0, notificationService_1.createAndEmitNotification)({
            userId: providerUserId,
            role: enums_1.UserRole.PROVIDER,
            type: enums_1.NotificationType.PAYMENT_STATUS_CHANGED,
            title: "Direct payment declared",
            message: `Customer declared a direct payment of ₦${declaredMajor.toLocaleString()} for ${booking.bookingReference}. Please confirm receipt.`,
            reference: booking.bookingReference,
            bookingId: booking._id,
        });
        (0, notificationService_1.notifyBookingEvent)(providerUserId, "booking:updated", booking);
        return void res.status(enums_1.Http.Created).json({
            success: true,
            status: enums_1.Http.Created,
            message: "Direct payment declared. Awaiting provider confirmation (funds are paid directly, not held by Pixora).",
            data: { booking, transaction: tx },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.declareDirectPayment = declareDirectPayment;
const confirmDirectPayment = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d;
    try {
        const { bookingId } = req.params;
        const { transactionId } = req.body;
        const booking = yield bookingModel_1.default.findById(bookingId).populate({
            path: "providerId",
            select: "userId businessName",
        });
        if (!booking) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Booking not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const providerUserId = String((_a = booking.providerId) === null || _a === void 0 ? void 0 : _a.userId);
        if (providerUserId !== ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) &&
            ((_c = req.user) === null || _c === void 0 ? void 0 : _c.role) !== enums_1.UserRole.ADMIN) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "Only the assigned provider can confirm direct payment receipt",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        if (booking.paymentMethod !== enums_1.PaymentMethod.DIRECT) {
            return next(new mainError_1.mainError({
                name: "Invalid Payment Method",
                message: "This booking does not use direct payment",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const txFilter = {
            bookingId: booking._id,
            type: enums_1.TransactionType.DIRECT_DECLARED,
            status: enums_1.TransactionStatus.PENDING,
        };
        if (transactionId && !mongoose_1.default.Types.ObjectId.isValid(transactionId)) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Invalid payment transaction ID",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (transactionId) {
            txFilter._id = transactionId;
        }
        const tx = yield paymentTransactionModel_1.default.findOne(txFilter);
        if (!tx) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "No pending direct payment declaration found to confirm",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        if (tx.amountMinor > booking.outstandingAmountMinor) {
            return next(new mainError_1.mainError({
                name: "Payment Amount Exceeded",
                message: "This declaration exceeds the booking's outstanding balance",
                status: enums_1.Http.Conflict,
                success: false,
            }));
        }
        const confirmedTx = yield paymentTransactionModel_1.default.findOneAndUpdate({ _id: tx._id, status: enums_1.TransactionStatus.PENDING }, {
            $set: {
                status: enums_1.TransactionStatus.SUCCEEDED,
                confirmedBy: new mongoose_1.default.Types.ObjectId((_d = req.user) === null || _d === void 0 ? void 0 : _d.userId),
                verifiedAt: new Date(),
            },
        }, { new: true });
        if (!confirmedTx) {
            return next(new mainError_1.mainError({
                name: "Payment Already Confirmed",
                message: "This direct payment declaration has already been confirmed",
                status: enums_1.Http.Conflict,
                success: false,
            }));
        }
        const updatedBooking = yield bookingModel_1.default.findOneAndUpdate({
            _id: booking._id,
            paymentMethod: enums_1.PaymentMethod.DIRECT,
            $expr: { $gte: ["$outstandingAmountMinor", tx.amountMinor] },
        }, [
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
                            enums_1.PaymentStatus.PAID,
                            enums_1.PaymentStatus.PARTIALLY_PAID,
                        ],
                    },
                },
            },
        ], { new: true });
        if (!updatedBooking) {
            yield paymentTransactionModel_1.default.updateOne({ _id: confirmedTx._id, status: enums_1.TransactionStatus.SUCCEEDED }, {
                $set: { status: enums_1.TransactionStatus.PENDING },
                $unset: { confirmedBy: 1, verifiedAt: 1 },
            });
            return next(new mainError_1.mainError({
                name: "Payment Amount Exceeded",
                message: "The outstanding balance changed; refresh and try again",
                status: enums_1.Http.Conflict,
                success: false,
            }));
        }
        booking.amountPaidMinor = updatedBooking.amountPaidMinor;
        booking.outstandingAmountMinor = updatedBooking.outstandingAmountMinor;
        booking.paymentStatus = updatedBooking.paymentStatus;
        yield (0, notificationService_1.createAndEmitNotification)({
            userId: booking.customerId,
            role: enums_1.UserRole.CUSTOMER,
            type: enums_1.NotificationType.PAYMENT_CONFIRMED,
            title: "Direct payment confirmed",
            message: `Provider confirmed your direct payment for ${booking.bookingReference}.`,
            reference: booking.bookingReference,
            bookingId: booking._id,
        });
        (0, notificationService_1.notifyBookingEvent)(booking.customerId, "booking:updated", booking);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Direct payment receipt confirmed",
            data: { booking: updatedBooking, transaction: confirmedTx },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.confirmDirectPayment = confirmDirectPayment;
// -------------------- OPTION B: PIXORA-SECURED PAYMENT --------------------
const initializeSecuredPayment = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e, _f;
    try {
        const { bookingId } = req.params;
        const { amount, milestoneLabel, idempotencyKey } = req.body;
        const booking = yield bookingModel_1.default.findById(bookingId);
        if (!booking) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Booking not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        if (String(booking.customerId) !== ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId)) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "Only the booking customer can initiate secured payment",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        if (booking.paymentMethod !== enums_1.PaymentMethod.PIXORA_SECURED) {
            return next(new mainError_1.mainError({
                name: "Invalid Payment Method",
                message: "This booking is configured for direct payment",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (booking.outstandingAmountMinor <= 0) {
            return next(new mainError_1.mainError({
                name: "Already Paid",
                message: "This booking has no outstanding secured balance",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const requestedMinor = amount !== undefined
            ? (0, helperFunctions_1.toMinorUnits)(Number(amount))
            : booking.outstandingAmountMinor;
        if (requestedMinor <= 0 ||
            requestedMinor > booking.outstandingAmountMinor) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: `Payment amount must be between ₦1 and ₦${(0, helperFunctions_1.toMajorUnits)(booking.outstandingAmountMinor).toLocaleString()}`,
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (!isPaystackConfigured()) {
            return void res.status(503).json({
                success: false,
                status: 503,
                configured: false,
                message: "Pixora-Secured payment provider credentials (PAYSTACK_SECRET_KEY) are not configured on the server yet. Integration architecture is ready.",
                data: {
                    bookingReference: booking.bookingReference,
                    currency: booking.currency,
                    requestedAmountMinor: requestedMinor,
                    outstandingAmountMinor: booking.outstandingAmountMinor,
                },
            });
        }
        if (idempotencyKey) {
            const existing = yield paymentTransactionModel_1.default
                .findOne({ idempotencyKey: String(idempotencyKey) })
                .lean();
            if (existing) {
                return void res.status(enums_1.Http.Ok).json({
                    success: true,
                    status: enums_1.Http.Ok,
                    message: "Secured payment already initialized",
                    data: { transaction: existing },
                });
            }
        }
        const reference = `PXSEC-${booking.bookingReference}-${Date.now()}`;
        const callbackUrl = `${process.env.FRONTEND_URL || process.env.APP_URL || "http://localhost:5173"}/dashboard?payment_ref=${reference}`;
        const paystackResp = yield axios_1.default.post("https://api.paystack.co/transaction/initialize", {
            email: (_b = req.user) === null || _b === void 0 ? void 0 : _b.email,
            amount: requestedMinor,
            currency: booking.currency,
            reference,
            callback_url: callbackUrl,
            metadata: {
                bookingId: String(booking._id),
                bookingReference: booking.bookingReference,
                milestoneLabel: milestoneLabel || "Secured Booking Payment",
            },
        }, {
            headers: {
                Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
                "Content-Type": "application/json",
            },
        });
        const tx = yield paymentTransactionModel_1.default.create({
            bookingId: booking._id,
            bookingReference: booking.bookingReference,
            customerId: booking.customerId,
            providerId: booking.providerId,
            paymentMethod: enums_1.PaymentMethod.PIXORA_SECURED,
            type: enums_1.TransactionType.SECURED_PAYMENT,
            status: enums_1.TransactionStatus.INITIATED,
            currency: booking.currency,
            amountMinor: requestedMinor,
            serviceAmountMinor: Math.min(requestedMinor, booking.agreedPriceMinor),
            customerFeeMinor: Math.max(0, requestedMinor - Math.min(requestedMinor, booking.agreedPriceMinor)),
            providerCommissionMinor: 0,
            milestoneLabel: milestoneLabel || "Secured Booking Payment",
            releaseConditions: "Released upon job completion confirmation and authorized payout review.",
            cancellationConditions: "Subject to Pixora cancellation policy before job start.",
            refundConditions: "Refundable upon verified cancellation or dispute resolution.",
            providerReference: reference,
            idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
        });
        return void res.status(enums_1.Http.Created).json({
            success: true,
            status: enums_1.Http.Created,
            message: "Secured payment initialized",
            data: {
                authorizationUrl: (_d = (_c = paystackResp.data) === null || _c === void 0 ? void 0 : _c.data) === null || _d === void 0 ? void 0 : _d.authorization_url,
                accessCode: (_f = (_e = paystackResp.data) === null || _e === void 0 ? void 0 : _e.data) === null || _f === void 0 ? void 0 : _f.access_code,
                reference,
                transaction: tx,
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.initializeSecuredPayment = initializeSecuredPayment;
const applyVerifiedSecuredPayment = (providerReference, verifiedAmountMinor, verifiedCurrency, gatewayPayload) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const tx = yield paymentTransactionModel_1.default.findOne({ providerReference });
    if (!tx)
        return null;
    // Idempotent duplicate-payment guard
    if (tx.status === enums_1.TransactionStatus.HELD ||
        tx.status === enums_1.TransactionStatus.SUCCEEDED ||
        tx.status === enums_1.TransactionStatus.RELEASED) {
        return tx;
    }
    if (verifiedAmountMinor < tx.amountMinor ||
        verifiedCurrency.toUpperCase() !== tx.currency.toUpperCase()) {
        tx.status = enums_1.TransactionStatus.FAILED;
        tx.notes = "Amount or currency mismatch during gateway verification";
        tx.metadata = gatewayPayload;
        yield tx.save();
        return tx;
    }
    tx.status = enums_1.TransactionStatus.HELD;
    tx.verifiedAt = new Date();
    tx.metadata = gatewayPayload;
    yield tx.save();
    const booking = yield bookingModel_1.default.findById(tx.bookingId).populate({
        path: "providerId",
        select: "userId",
    });
    if (booking) {
        booking.amountPaidMinor += tx.amountMinor;
        booking.amountSecuredMinor += tx.amountMinor;
        booking.amountHeldMinor += tx.amountMinor;
        booking.outstandingAmountMinor = Math.max(0, booking.customerTotalMinor - booking.amountPaidMinor);
        booking.paymentStatus =
            booking.outstandingAmountMinor === 0
                ? enums_1.PaymentStatus.HELD
                : enums_1.PaymentStatus.PARTIALLY_PAID;
        yield booking.save();
        const providerUserId = String(((_a = booking.providerId) === null || _a === void 0 ? void 0 : _a.userId) || "");
        yield (0, notificationService_1.createAndEmitNotification)({
            userId: booking.customerId,
            role: enums_1.UserRole.CUSTOMER,
            type: enums_1.NotificationType.PAYMENT_CONFIRMED,
            title: "Secured payment verified",
            message: `₦${(0, helperFunctions_1.toMajorUnits)(tx.amountMinor).toLocaleString()} secured for ${booking.bookingReference}.`,
            reference: booking.bookingReference,
            bookingId: booking._id,
        });
        if (providerUserId) {
            yield (0, notificationService_1.createAndEmitNotification)({
                userId: providerUserId,
                role: enums_1.UserRole.PROVIDER,
                type: enums_1.NotificationType.PAYMENT_CONFIRMED,
                title: "Booking payment secured",
                message: `Customer secured ₦${(0, helperFunctions_1.toMajorUnits)(tx.amountMinor).toLocaleString()} for ${booking.bookingReference}.`,
                reference: booking.bookingReference,
                bookingId: booking._id,
            });
        }
    }
    return tx;
});
const verifySecuredPayment = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { reference } = req.params;
        if (!isPaystackConfigured()) {
            return next(new mainError_1.mainError({
                name: "Configuration Error",
                message: "Payment verification requires PAYSTACK_SECRET_KEY to be configured",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const tx = yield paymentTransactionModel_1.default.findOne({
            providerReference: reference,
        });
        if (!tx) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Payment transaction not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const verifyResp = yield axios_1.default.get(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
            headers: {
                Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
            },
        });
        const gatewayData = (_a = verifyResp.data) === null || _a === void 0 ? void 0 : _a.data;
        if ((gatewayData === null || gatewayData === void 0 ? void 0 : gatewayData.status) !== "success") {
            return next(new mainError_1.mainError({
                name: "Payment Verification Failed",
                message: "Payment has not succeeded on the payment gateway",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const updatedTx = yield applyVerifiedSecuredPayment(reference, Number(gatewayData.amount), String(gatewayData.currency || "NGN"), gatewayData);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Secured payment verified successfully",
            data: updatedTx,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.verifySecuredPayment = verifySecuredPayment;
const handlePaystackWebhook = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const secret = (_a = process.env.PAYSTACK_SECRET_KEY) === null || _a === void 0 ? void 0 : _a.trim();
        if (!secret) {
            return next(new mainError_1.mainError({
                name: "Configuration Error",
                message: "Paystack webhook secret is not configured",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const signature = req.headers["x-paystack-signature"];
        if (!signature) {
            return next(new mainError_1.mainError({
                name: "Webhook Verification Error",
                message: "Missing Paystack signature header",
                status: enums_1.Http.Unauthorized,
                success: false,
            }));
        }
        const rawBody = req.rawBody || JSON.stringify(req.body);
        const expectedHash = crypto_1.default
            .createHmac("sha512", secret)
            .update(rawBody)
            .digest("hex");
        const sigBuf = Buffer.from(signature);
        const expBuf = Buffer.from(expectedHash);
        if (sigBuf.length !== expBuf.length ||
            !crypto_1.default.timingSafeEqual(sigBuf, expBuf)) {
            return next(new mainError_1.mainError({
                name: "Webhook Verification Error",
                message: "Invalid webhook signature",
                status: enums_1.Http.Unauthorized,
                success: false,
            }));
        }
        const event = req.body;
        if ((event === null || event === void 0 ? void 0 : event.event) === "charge.success" && ((_b = event === null || event === void 0 ? void 0 : event.data) === null || _b === void 0 ? void 0 : _b.reference)) {
            yield applyVerifiedSecuredPayment(String(event.data.reference), Number(event.data.amount), String(event.data.currency || "NGN"), event.data);
        }
        return void res.status(enums_1.Http.Ok).json({ received: true });
    }
    catch (error) {
        next(error);
    }
});
exports.handlePaystackWebhook = handlePaystackWebhook;
// -------------------- PAYOUT REQUESTS & TRANSACTIONS --------------------
const requestBookingPayout = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { bookingId } = req.params;
        const profile = yield providerProfileModel_1.default
            .findOne({ userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId })
            .lean();
        if (!profile) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Provider profile not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const booking = yield bookingModel_1.default.findOne({
            _id: bookingId,
            providerId: profile._id,
        });
        if (!booking) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Booking not found for this provider",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        if (booking.bookingStatus !== enums_1.BookingStatus.COMPLETED) {
            return next(new mainError_1.mainError({
                name: "Payout Ineligible",
                message: "Payouts can only be requested after the booking is completed",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (booking.paymentMethod !== enums_1.PaymentMethod.PIXORA_SECURED) {
            return next(new mainError_1.mainError({
                name: "Payout Inapplicable",
                message: "Direct-payment bookings are settled directly with the customer; no platform payout is held.",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (booking.amountHeldMinor <= 0) {
            return next(new mainError_1.mainError({
                name: "No Held Funds",
                message: "No secured funds are currently held for this booking",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (booking.payoutStatus !== enums_1.PayoutStatus.NOT_REQUESTED) {
            return next(new mainError_1.mainError({
                name: "Duplicate Payout Request",
                message: "A payout request has already been submitted for this booking",
                status: enums_1.Http.Conflict,
                success: false,
            }));
        }
        booking.payoutStatus = enums_1.PayoutStatus.REQUESTED;
        yield booking.save();
        const tx = yield paymentTransactionModel_1.default.create({
            bookingId: booking._id,
            bookingReference: booking.bookingReference,
            customerId: booking.customerId,
            providerId: booking.providerId,
            paymentMethod: enums_1.PaymentMethod.PIXORA_SECURED,
            type: enums_1.TransactionType.PAYOUT_REQUEST,
            status: enums_1.TransactionStatus.PENDING,
            currency: booking.currency,
            amountMinor: booking.providerNetMinor,
            serviceAmountMinor: booking.agreedPriceMinor,
            customerFeeMinor: booking.customerFeeMinor,
            providerCommissionMinor: booking.providerCommissionMinor,
            idempotencyKey: `payout-req-${booking._id}`,
            notes: "Provider payout request awaiting authorized release",
        });
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Payout request submitted for admin approval",
            data: { booking, transaction: tx },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.requestBookingPayout = requestBookingPayout;
const listTransactions = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const filter = {};
        if (((_a = req.user) === null || _a === void 0 ? void 0 : _a.role) === enums_1.UserRole.CUSTOMER) {
            filter.customerId = req.user.userId;
        }
        else if (((_b = req.user) === null || _b === void 0 ? void 0 : _b.role) === enums_1.UserRole.PROVIDER) {
            const profile = yield providerProfileModel_1.default
                .findOne({ userId: req.user.userId })
                .select("_id")
                .lean();
            if (!profile) {
                return void res.status(enums_1.Http.Ok).json({
                    success: true,
                    status: enums_1.Http.Ok,
                    message: "Transactions retrieved",
                    data: [],
                });
            }
            filter.providerId = profile._id;
        }
        const transactions = yield paymentTransactionModel_1.default
            .find(filter)
            .populate("bookingId", "bookingReference bookingStatus paymentStatus")
            .sort({ createdAt: -1 })
            .lean();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Transactions retrieved successfully",
            data: transactions,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listTransactions = listTransactions;
