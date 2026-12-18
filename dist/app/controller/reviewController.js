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
exports.listProviderReviews = exports.createReview = void 0;
const bookingModel_1 = __importDefault(require("../model/bookingModel"));
const reviewModel_1 = __importDefault(require("../model/reviewModel"));
const providerProfileModel_1 = __importDefault(require("../model/providerProfileModel"));
const mainError_1 = require("../../error/mainError");
const enums_1 = require("../../utils/enums");
const notificationService_1 = require("../../utils/notificationService");
const validateRatingField = (val, fieldName) => {
    if (val === undefined || val === null || val === "")
        return undefined;
    const num = Number(val);
    if (Number.isNaN(num) || num < 1 || num > 5) {
        throw new mainError_1.mainError({
            name: "Validation Error",
            message: `${fieldName} must be between 1 and 5`,
            status: enums_1.Http.Bad_Request,
            success: false,
        });
    }
    return num;
};
const createReview = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { bookingId, overallRating, qualityRating, communicationRating, professionalismRating, timelinessRating, valueRating, comment, } = req.body;
        if (!bookingId || overallRating === undefined) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Booking ID and overall rating are required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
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
                message: "Only the booking customer can review this job",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        if (booking.bookingStatus !== enums_1.BookingStatus.COMPLETED) {
            return next(new mainError_1.mainError({
                name: "Ineligible Review",
                message: "Reviews can only be submitted for completed bookings",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const existing = yield reviewModel_1.default
            .findOne({ bookingId: booking._id })
            .lean();
        if (existing) {
            return next(new mainError_1.mainError({
                name: "Duplicate Review",
                message: "A review has already been submitted for this booking",
                status: enums_1.Http.Conflict,
                success: false,
            }));
        }
        const overall = validateRatingField(overallRating, "Overall rating");
        const isVerifiedTransaction = [
            enums_1.PaymentStatus.PAID,
            enums_1.PaymentStatus.HELD,
            enums_1.PaymentStatus.RELEASED,
        ].includes(booking.paymentStatus);
        const review = yield reviewModel_1.default.create({
            bookingId: booking._id,
            customerId: booking.customerId,
            providerId: booking.providerId._id,
            overallRating: overall,
            qualityRating: validateRatingField(qualityRating, "Quality rating"),
            communicationRating: validateRatingField(communicationRating, "Communication rating"),
            professionalismRating: validateRatingField(professionalismRating, "Professionalism rating"),
            timelinessRating: validateRatingField(timelinessRating, "Timeliness rating"),
            valueRating: validateRatingField(valueRating, "Value rating"),
            comment: comment ? String(comment).trim() : undefined,
            isVerifiedTransaction,
        });
        const stats = yield reviewModel_1.default.aggregate([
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
            yield providerProfileModel_1.default.findByIdAndUpdate(booking.providerId._id, {
                $set: {
                    ratingAverage: Number(stats[0].avgRating.toFixed(2)),
                    ratingCount: stats[0].count,
                },
            });
        }
        const providerUserId = String(((_b = booking.providerId) === null || _b === void 0 ? void 0 : _b.userId) || "");
        if (providerUserId) {
            yield (0, notificationService_1.createAndEmitNotification)({
                userId: providerUserId,
                role: enums_1.UserRole.PROVIDER,
                type: enums_1.NotificationType.REVIEW_RECEIVED,
                title: `New ${overall}-star review`,
                message: `You received a new review for booking ${booking.bookingReference}.`,
                reference: booking.bookingReference,
                bookingId: booking._id,
            });
        }
        yield review.populate("customerId", "fullName avatarUrl");
        return void res.status(enums_1.Http.Created).json({
            success: true,
            status: enums_1.Http.Created,
            message: "Review submitted successfully",
            data: review,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.createReview = createReview;
const listProviderReviews = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { providerId } = req.params;
        const reviews = yield reviewModel_1.default
            .find({ providerId })
            .populate("customerId", "fullName avatarUrl")
            .sort({ createdAt: -1 })
            .lean();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Provider reviews retrieved",
            data: reviews,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listProviderReviews = listProviderReviews;
