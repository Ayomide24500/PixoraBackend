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
exports.cancelBooking = exports.confirmBookingCompletion = exports.requestBookingCompletion = exports.startBookingWork = exports.confirmBookingAgreement = exports.respondToBooking = exports.getBookingById = exports.listBookings = exports.createBooking = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const bookingModel_1 = __importDefault(require("../model/bookingModel"));
const providerProfileModel_1 = __importDefault(require("../model/providerProfileModel"));
const serviceModel_1 = __importDefault(require("../model/serviceModel"));
const categoryModel_1 = __importDefault(require("../model/categoryModel"));
const conversationModel_1 = __importDefault(require("../model/conversationModel"));
const paymentTransactionModel_1 = __importDefault(require("../model/paymentTransactionModel"));
const reviewModel_1 = __importDefault(require("../model/reviewModel"));
const mainError_1 = require("../../error/mainError");
const enums_1 = require("../../utils/enums");
const helperFunctions_1 = require("../../utils/helperFunctions");
const notificationService_1 = require("../../utils/notificationService");
const ALLOWED_TRANSITIONS = {
    [enums_1.BookingStatus.PENDING]: [
        enums_1.BookingStatus.ACCEPTED,
        enums_1.BookingStatus.REJECTED,
        enums_1.BookingStatus.CANCELLED,
    ],
    [enums_1.BookingStatus.ACCEPTED]: [enums_1.BookingStatus.CONFIRMED, enums_1.BookingStatus.CANCELLED],
    [enums_1.BookingStatus.CONFIRMED]: [
        enums_1.BookingStatus.IN_PROGRESS,
        enums_1.BookingStatus.AWAITING_COMPLETION,
        enums_1.BookingStatus.CANCELLED,
        enums_1.BookingStatus.DISPUTED,
    ],
    [enums_1.BookingStatus.IN_PROGRESS]: [
        enums_1.BookingStatus.AWAITING_COMPLETION,
        enums_1.BookingStatus.COMPLETED,
        enums_1.BookingStatus.DISPUTED,
    ],
    [enums_1.BookingStatus.AWAITING_COMPLETION]: [
        enums_1.BookingStatus.COMPLETED,
        enums_1.BookingStatus.DISPUTED,
    ],
    [enums_1.BookingStatus.COMPLETED]: [enums_1.BookingStatus.DISPUTED],
    [enums_1.BookingStatus.REJECTED]: [],
    [enums_1.BookingStatus.CANCELLED]: [],
    [enums_1.BookingStatus.DISPUTED]: [enums_1.BookingStatus.COMPLETED, enums_1.BookingStatus.CANCELLED],
};
const assertTransitionAllowed = (current, nextStatus) => {
    const allowed = ALLOWED_TRANSITIONS[current] || [];
    if (!allowed.includes(nextStatus)) {
        throw new mainError_1.mainError({
            name: "Invalid Booking Transition",
            message: `Cannot transition booking from "${current}" to "${nextStatus}"`,
            status: enums_1.Http.Bad_Request,
            success: false,
        });
    }
};
const generateUniqueReference = () => __awaiter(void 0, void 0, void 0, function* () {
    for (let i = 0; i < 6; i++) {
        const ref = (0, helperFunctions_1.generateBookingReference)();
        const exists = yield bookingModel_1.default
            .findOne({ bookingReference: ref })
            .select("_id")
            .lean();
        if (!exists)
            return ref;
    }
    return `PX-${Date.now().toString().slice(-6)}`;
});
const bookingAgreementText = (service, eventDate, location, priceMinor, commissionMinor, creatorShareMinor, currency) => `Service: ${service}. Booking date: ${eventDate.toISOString()}. Location: ${location}. Agreed booking price: ${currency} ${(priceMinor / 100).toFixed(2)}. Pixora commission (10%): ${currency} ${(commissionMinor / 100).toFixed(2)}. Creator expected share (90%): ${currency} ${(creatorShareMinor / 100).toFixed(2)}. These are agreement and accounting figures only; Pixora payment processing, custody, and payouts are disabled. The customer is responsible for providing accurate requirements and access; the creator is responsible for delivering the agreed service. The parties must document any deposit, balance, cancellation, or rescheduling changes in the booking conversation. No automated refund is promised. Either party may use Pixora's dispute process for a booking issue. Agreement version v1.0.`;
const createBooking = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const customerId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId;
        const { providerId, categoryId, serviceId, serviceDescription, jobDescription, proposedPrice, eventDate, eventTime, durationHours, locationText, paymentMethod, customerTermsAccepted, } = req.body;
        if (!providerId || !eventDate || !locationText || !paymentMethod) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Provider, event date, location, and payment method are required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (!customerTermsAccepted) {
            return next(new mainError_1.mainError({
                name: "Terms Required",
                message: "You must read and accept the Pixora Booking & Payment Terms before submitting",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (!Object.values(enums_1.PaymentMethod).includes(paymentMethod)) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Payment method must be 'direct' or 'pixora_secured'",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (paymentMethod === enums_1.PaymentMethod.PIXORA_SECURED) {
            return next(new mainError_1.mainError({
                name: "Payment Method Unavailable",
                message: "Pixora-secured payments are unavailable. Choose direct payment to the provider.",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const provider = yield providerProfileModel_1.default
            .findById(providerId)
            .populate("userId", "fullName email isActive isSuspended");
        if (!provider || !provider.isActive || !provider.isAcceptingBookings) {
            return next(new mainError_1.mainError({
                name: "Unavailable Provider",
                message: "This provider is not currently accepting bookings",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (String(provider.userId._id) === String(customerId)) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "You cannot create a booking with your own provider profile",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const parsedDate = new Date(eventDate);
        if (Number.isNaN(parsedDate.getTime())) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Invalid event date",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const dateISO = parsedDate.toISOString().slice(0, 10);
        if (provider.blockedDates.includes(dateISO)) {
            return next(new mainError_1.mainError({
                name: "Date Unavailable",
                message: "The provider has marked this date as unavailable",
                status: enums_1.Http.Conflict,
                success: false,
            }));
        }
        const dayStart = new Date(`${dateISO}T00:00:00.000Z`);
        const dayEnd = new Date(`${dateISO}T23:59:59.999Z`);
        const conflict = yield bookingModel_1.default
            .findOne({
            providerId: provider._id,
            eventDate: { $gte: dayStart, $lte: dayEnd },
            bookingStatus: {
                $in: [
                    enums_1.BookingStatus.CONFIRMED,
                    enums_1.BookingStatus.IN_PROGRESS,
                    enums_1.BookingStatus.AWAITING_COMPLETION,
                ],
            },
        })
            .lean();
        if (conflict) {
            return next(new mainError_1.mainError({
                name: "Schedule Conflict",
                message: "This provider already has a confirmed booking on the selected date",
                status: enums_1.Http.Conflict,
                success: false,
            }));
        }
        let resolvedCategoryId = categoryId;
        let resolvedServiceDesc = serviceDescription
            ? String(serviceDescription).trim()
            : "";
        let authoritativePrice = 0;
        let resolvedServiceId;
        if (serviceId && mongoose_1.default.Types.ObjectId.isValid(serviceId)) {
            const srv = yield serviceModel_1.default
                .findOne({
                _id: serviceId,
                providerId: provider._id,
                isActive: true,
            })
                .lean();
            if (!srv) {
                return next(new mainError_1.mainError({
                    name: "Not Found",
                    message: "Selected service not found for this provider",
                    status: enums_1.Http.Bad,
                    success: false,
                }));
            }
            resolvedServiceId = srv._id;
            resolvedCategoryId = resolvedCategoryId || String(srv.categoryId);
            resolvedServiceDesc = resolvedServiceDesc || srv.title;
            authoritativePrice = srv.basePrice;
        }
        else {
            const numericProposed = Number(proposedPrice);
            if (!Number.isNaN(numericProposed) && numericProposed > 0) {
                authoritativePrice = numericProposed;
            }
            else if (provider.priceRangeMin > 0) {
                authoritativePrice = provider.priceRangeMin;
            }
        }
        if (authoritativePrice <= 0) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "A valid agreed service price or published service package is required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (!resolvedCategoryId) {
            if (provider.categoryIds.length > 0) {
                resolvedCategoryId = String(provider.categoryIds[0]);
            }
            else {
                const fallbackCat = yield categoryModel_1.default.findOne().lean();
                if (!fallbackCat) {
                    return next(new mainError_1.mainError({
                        name: "Validation Error",
                        message: "Service category is required",
                        status: enums_1.Http.Bad_Request,
                        success: false,
                    }));
                }
                resolvedCategoryId = String(fallbackCat._id);
            }
        }
        if (!resolvedServiceDesc) {
            const catDoc = yield categoryModel_1.default.findById(resolvedCategoryId).lean();
            resolvedServiceDesc = (catDoc === null || catDoc === void 0 ? void 0 : catDoc.name) || "Visual Production Service";
        }
        const breakdown = (0, helperFunctions_1.calculatePixoraFees)(authoritativePrice, provider.currency || "NGN");
        const outstandingMinor = breakdown.serviceAmountMinor;
        const bookingReference = yield generateUniqueReference();
        const booking = yield bookingModel_1.default.create({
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
            paymentStatus: enums_1.PaymentStatus.UNPAID,
            bookingStatus: enums_1.BookingStatus.PENDING,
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
        const providerUserId = provider.userId._id;
        yield conversationModel_1.default.findOneAndUpdate({
            customerId,
            providerProfileId: provider._id,
            bookingId: booking._id,
        }, {
            $setOnInsert: {
                customerId,
                providerProfileId: provider._id,
                providerUserId,
                bookingId: booking._id,
            },
        }, { upsert: true, new: true });
        yield (0, notificationService_1.createAndEmitNotification)({
            userId: providerUserId,
            role: enums_1.UserRole.PROVIDER,
            type: enums_1.NotificationType.BOOKING_REQUEST,
            title: "New booking request",
            message: `${(_b = req.user) === null || _b === void 0 ? void 0 : _b.fullName} requested ${resolvedServiceDesc} on ${dateISO}.`,
            reference: bookingReference,
            bookingId: booking._id,
        });
        yield (0, notificationService_1.createAndEmitNotification)({
            userId: customerId,
            role: enums_1.UserRole.CUSTOMER,
            type: enums_1.NotificationType.BOOKING_REQUEST,
            title: "Booking request sent",
            message: `Your request ${bookingReference} was sent to ${provider.businessName || provider.userId.fullName}.`,
            reference: bookingReference,
            bookingId: booking._id,
        });
        (0, notificationService_1.notifyBookingEvent)(providerUserId, "booking:updated", booking);
        yield booking.populate([
            { path: "customerId", select: "fullName email phone avatarUrl" },
            {
                path: "providerId",
                select: "businessName city state area verificationStatus userId",
                populate: { path: "userId", select: "fullName email avatarUrl" },
            },
            { path: "categoryId", select: "name slug" },
        ]);
        return void res.status(enums_1.Http.Created).json({
            success: true,
            status: enums_1.Http.Created,
            message: "Booking request submitted successfully",
            data: booking,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.createBooking = createBooking;
const listBookings = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { status, paymentMethod } = req.query;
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
                    message: "Bookings retrieved",
                    data: [],
                });
            }
            filter.providerId = profile._id;
        }
        if (status &&
            Object.values(enums_1.BookingStatus).includes(status)) {
            filter.bookingStatus = status;
        }
        if (paymentMethod &&
            Object.values(enums_1.PaymentMethod).includes(paymentMethod)) {
            filter.paymentMethod = paymentMethod;
        }
        const bookings = yield bookingModel_1.default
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
        const reviews = yield reviewModel_1.default
            .find({ bookingId: { $in: bookingIds } })
            .select("bookingId overallRating")
            .lean();
        const reviewedMap = new Map(reviews.map((r) => [String(r.bookingId), r]));
        const enriched = bookings.map((b) => (Object.assign(Object.assign({}, b), { hasReview: reviewedMap.has(String(b._id)) })));
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Bookings retrieved successfully",
            data: enriched,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listBookings = listBookings;
const getBookingById = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e, _f;
    try {
        const { id } = req.params;
        const booking = yield bookingModel_1.default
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
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Booking not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const providerUserId = String(((_b = (_a = booking.providerId) === null || _a === void 0 ? void 0 : _a.userId) === null || _b === void 0 ? void 0 : _b._id) || "");
        const isOwner = String(((_c = booking.customerId) === null || _c === void 0 ? void 0 : _c._id) || booking.customerId) ===
            ((_d = req.user) === null || _d === void 0 ? void 0 : _d.userId) ||
            providerUserId === ((_e = req.user) === null || _e === void 0 ? void 0 : _e.userId) ||
            ((_f = req.user) === null || _f === void 0 ? void 0 : _f.role) === enums_1.UserRole.ADMIN;
        if (!isOwner) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "You are not authorized to view this booking",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        const transactions = yield paymentTransactionModel_1.default
            .find({ bookingId: booking._id })
            .sort({ createdAt: -1 })
            .lean();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Booking details retrieved",
            data: {
                booking,
                transactions,
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.getBookingById = getBookingById;
const loadAuthorizedBooking = (bookingId, req) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e;
    const booking = yield bookingModel_1.default.findById(bookingId).populate({
        path: "providerId",
        select: "businessName userId",
        populate: { path: "userId", select: "fullName email" },
    });
    if (!booking) {
        throw new mainError_1.mainError({
            name: "Not Found",
            message: "Booking not found",
            status: enums_1.Http.Bad,
            success: false,
        });
    }
    const providerUserId = String(((_b = (_a = booking.providerId) === null || _a === void 0 ? void 0 : _a.userId) === null || _b === void 0 ? void 0 : _b._id) || "");
    const isCustomer = String(booking.customerId) === ((_c = req.user) === null || _c === void 0 ? void 0 : _c.userId);
    const isProvider = providerUserId === ((_d = req.user) === null || _d === void 0 ? void 0 : _d.userId);
    const isAdmin = ((_e = req.user) === null || _e === void 0 ? void 0 : _e.role) === enums_1.UserRole.ADMIN;
    return { booking, providerUserId, isCustomer, isProvider, isAdmin };
});
const respondToBooking = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const { id } = req.params;
        const { action, agreedPrice, note, agreementAccepted } = req.body;
        const { booking, providerUserId, isProvider } = yield loadAuthorizedBooking(id, req);
        if (!isProvider) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "Only the assigned provider can respond to this booking",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        if (action !== "accept" && action !== "reject") {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Action must be 'accept' or 'reject'",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const nextStatus = action === "accept" ? enums_1.BookingStatus.ACCEPTED : enums_1.BookingStatus.REJECTED;
        assertTransitionAllowed(booking.bookingStatus, nextStatus);
        if (action === "accept" && agreementAccepted !== true) {
            return next(new mainError_1.mainError({
                name: "Agreement Required",
                message: "Review and accept the booking financial agreement before accepting this request",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (action === "accept" && agreedPrice !== undefined) {
            const numericPrice = Number(agreedPrice);
            if (!Number.isNaN(numericPrice) && numericPrice > 0) {
                const breakdown = (0, helperFunctions_1.calculatePixoraFees)(numericPrice, booking.currency);
                booking.agreedPrice = breakdown.serviceAmount;
                booking.agreedPriceMinor = breakdown.serviceAmountMinor;
                booking.customerFeeMinor = 0;
                booking.customerTotalMinor = breakdown.serviceAmountMinor;
                booking.providerCommissionMinor = breakdown.providerCommissionMinor;
                booking.providerNetMinor = breakdown.providerNetMinor;
                const revision = (((_a = booking.agreementSnapshot) === null || _a === void 0 ? void 0 : _a.revision) || 1) + 1;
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
                    booking.paymentMethod === enums_1.PaymentMethod.PIXORA_SECURED
                        ? Math.max(0, breakdown.customerTotalMinor - booking.amountPaidMinor)
                        : Math.max(0, breakdown.serviceAmountMinor - booking.amountPaidMinor);
            }
        }
        booking.bookingStatus = nextStatus;
        if (action === "accept") {
            booking.providerAgreed = true;
            if (booking.agreementSnapshot) {
                booking.agreementSnapshot.providerAcceptedAt = new Date();
            }
        }
        else if (note) {
            booking.cancellationReason = String(note).trim();
        }
        yield booking.save();
        yield (0, notificationService_1.createAndEmitNotification)({
            userId: booking.customerId,
            role: enums_1.UserRole.CUSTOMER,
            type: action === "accept"
                ? enums_1.NotificationType.BOOKING_ACCEPTED
                : enums_1.NotificationType.BOOKING_REJECTED,
            title: action === "accept" ? "Booking accepted" : "Booking request declined",
            message: action === "accept"
                ? `${((_b = booking.providerId) === null || _b === void 0 ? void 0 : _b.businessName) || "Provider"} accepted ${booking.bookingReference}.`
                : `${((_c = booking.providerId) === null || _c === void 0 ? void 0 : _c.businessName) || "Provider"} declined ${booking.bookingReference}.`,
            reference: booking.bookingReference,
            bookingId: booking._id,
        });
        (0, notificationService_1.notifyBookingEvent)(booking.customerId, "booking:updated", booking);
        (0, notificationService_1.notifyBookingEvent)(providerUserId, "booking:updated", booking);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: action === "accept"
                ? "Booking accepted successfully"
                : "Booking declined",
            data: booking,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.respondToBooking = respondToBooking;
const confirmBookingAgreement = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { booking, providerUserId, isCustomer, isProvider } = yield loadAuthorizedBooking(id, req);
        if (!isCustomer && !isProvider) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "Unauthorized to confirm this booking",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        assertTransitionAllowed(booking.bookingStatus, enums_1.BookingStatus.CONFIRMED);
        const { paymentMethod } = req.body;
        if (paymentMethod === enums_1.PaymentMethod.PIXORA_SECURED) {
            return next(new mainError_1.mainError({
                name: "Payment Method Unavailable",
                message: "Pixora-secured payments are unavailable. This booking must use direct payment.",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (paymentMethod &&
            Object.values(enums_1.PaymentMethod).includes(paymentMethod) &&
            booking.amountPaidMinor === 0) {
            booking.paymentMethod = paymentMethod;
            booking.outstandingAmountMinor =
                paymentMethod === enums_1.PaymentMethod.PIXORA_SECURED
                    ? booking.customerTotalMinor
                    : booking.agreedPriceMinor;
        }
        if (isCustomer)
            booking.customerConfirmed = true;
        if (isProvider)
            booking.providerAgreed = true;
        if (booking.agreementSnapshot) {
            if (isCustomer)
                booking.agreementSnapshot.customerAcceptedAt = new Date();
            if (isProvider)
                booking.agreementSnapshot.providerAcceptedAt = new Date();
            if (!booking.agreementSnapshot.customerAcceptedAt ||
                !booking.agreementSnapshot.providerAcceptedAt) {
                yield booking.save();
                return void res.status(enums_1.Http.Ok).json({
                    success: true,
                    status: enums_1.Http.Ok,
                    message: "Agreement acceptance recorded; waiting for the other party",
                    data: booking,
                });
            }
        }
        booking.bookingStatus = enums_1.BookingStatus.CONFIRMED;
        yield booking.save();
        const targetUserId = isCustomer
            ? providerUserId
            : String(booking.customerId);
        const targetRole = isCustomer ? enums_1.UserRole.PROVIDER : enums_1.UserRole.CUSTOMER;
        yield (0, notificationService_1.createAndEmitNotification)({
            userId: targetUserId,
            role: targetRole,
            type: enums_1.NotificationType.BOOKING_CONFIRMED,
            title: "Booking confirmed",
            message: `Booking ${booking.bookingReference} is now confirmed by both parties.`,
            reference: booking.bookingReference,
            bookingId: booking._id,
        });
        (0, notificationService_1.notifyBookingEvent)(booking.customerId, "booking:updated", booking);
        (0, notificationService_1.notifyBookingEvent)(providerUserId, "booking:updated", booking);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Booking agreement confirmed",
            data: booking,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.confirmBookingAgreement = confirmBookingAgreement;
const startBookingWork = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { booking, providerUserId, isProvider } = yield loadAuthorizedBooking(id, req);
        if (!isProvider) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "Only the assigned provider can mark work in progress",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        assertTransitionAllowed(booking.bookingStatus, enums_1.BookingStatus.IN_PROGRESS);
        booking.bookingStatus = enums_1.BookingStatus.IN_PROGRESS;
        yield booking.save();
        (0, notificationService_1.notifyBookingEvent)(booking.customerId, "booking:updated", booking);
        (0, notificationService_1.notifyBookingEvent)(providerUserId, "booking:updated", booking);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Booking marked as in progress",
            data: booking,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.startBookingWork = startBookingWork;
const requestBookingCompletion = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const { booking, providerUserId, isProvider } = yield loadAuthorizedBooking(id, req);
        if (!isProvider) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "Only the assigned provider can request completion",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        assertTransitionAllowed(booking.bookingStatus, enums_1.BookingStatus.AWAITING_COMPLETION);
        booking.bookingStatus = enums_1.BookingStatus.AWAITING_COMPLETION;
        booking.completionRequestedAt = new Date();
        yield booking.save();
        yield (0, notificationService_1.createAndEmitNotification)({
            userId: booking.customerId,
            role: enums_1.UserRole.CUSTOMER,
            type: enums_1.NotificationType.BOOKING_COMPLETION_REQUESTED,
            title: "Completion confirmation requested",
            message: `${((_a = booking.providerId) === null || _a === void 0 ? void 0 : _a.businessName) || "Your provider"} marked ${booking.bookingReference} ready for your completion confirmation.`,
            reference: booking.bookingReference,
            bookingId: booking._id,
        });
        (0, notificationService_1.notifyBookingEvent)(booking.customerId, "booking:updated", booking);
        (0, notificationService_1.notifyBookingEvent)(providerUserId, "booking:updated", booking);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Completion confirmation requested from customer",
            data: booking,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.requestBookingCompletion = requestBookingCompletion;
const confirmBookingCompletion = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { booking, providerUserId, isCustomer } = yield loadAuthorizedBooking(id, req);
        if (!isCustomer) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "Only the customer can confirm job completion",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        assertTransitionAllowed(booking.bookingStatus, enums_1.BookingStatus.COMPLETED);
        booking.bookingStatus = enums_1.BookingStatus.COMPLETED;
        booking.completedAt = new Date();
        yield booking.save();
        yield providerProfileModel_1.default.findByIdAndUpdate(booking.providerId, {
            $inc: { completedJobsCount: 1 },
        });
        yield (0, notificationService_1.createAndEmitNotification)({
            userId: providerUserId,
            role: enums_1.UserRole.PROVIDER,
            type: enums_1.NotificationType.BOOKING_COMPLETED,
            title: "Booking completed",
            message: `Customer confirmed completion for ${booking.bookingReference}.`,
            reference: booking.bookingReference,
            bookingId: booking._id,
        });
        (0, notificationService_1.notifyBookingEvent)(booking.customerId, "booking:updated", booking);
        (0, notificationService_1.notifyBookingEvent)(providerUserId, "booking:updated", booking);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Booking completed! You can now leave a review.",
            data: booking,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.confirmBookingCompletion = confirmBookingCompletion;
const cancelBooking = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const { reason } = req.body;
        const { booking, providerUserId, isCustomer, isProvider, isAdmin } = yield loadAuthorizedBooking(id, req);
        if (!isCustomer && !isProvider && !isAdmin) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "Unauthorized to cancel this booking",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        assertTransitionAllowed(booking.bookingStatus, enums_1.BookingStatus.CANCELLED);
        booking.bookingStatus = enums_1.BookingStatus.CANCELLED;
        booking.cancelledBy = new mongoose_1.default.Types.ObjectId((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId);
        booking.cancellationReason = reason
            ? String(reason).trim()
            : "Cancelled by user";
        yield booking.save();
        const notifyTarget = isCustomer
            ? { userId: providerUserId, role: enums_1.UserRole.PROVIDER }
            : { userId: booking.customerId, role: enums_1.UserRole.CUSTOMER };
        yield (0, notificationService_1.createAndEmitNotification)({
            userId: notifyTarget.userId,
            role: notifyTarget.role,
            type: enums_1.NotificationType.BOOKING_CANCELLED,
            title: "Booking cancelled",
            message: `Booking ${booking.bookingReference} was cancelled.`,
            reference: booking.bookingReference,
            bookingId: booking._id,
        });
        (0, notificationService_1.notifyBookingEvent)(booking.customerId, "booking:updated", booking);
        (0, notificationService_1.notifyBookingEvent)(providerUserId, "booking:updated", booking);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Booking cancelled successfully",
            data: booking,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.cancelBooking = cancelBooking;
