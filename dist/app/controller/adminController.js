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
exports.authorizeSecuredRelease = exports.listAdminInquiries = exports.updateModerationEvent = exports.listModerationEvents = exports.resolveDispute = exports.listAdminDisputes = exports.deleteAdminReview = exports.listAdminReviews = exports.deleteAdminPortfolioItem = exports.listAdminPortfolios = exports.reviewProviderVerification = exports.listAdminProviders = exports.updateUserSuspension = exports.listAdminUsers = exports.getPlatformAnalytics = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const userModel_1 = __importDefault(require("../model/userModel"));
const providerProfileModel_1 = __importDefault(require("../model/providerProfileModel"));
const bookingModel_1 = __importDefault(require("../model/bookingModel"));
const paymentTransactionModel_1 = __importDefault(require("../model/paymentTransactionModel"));
const portfolioItemModel_1 = __importDefault(require("../model/portfolioItemModel"));
const reviewModel_1 = __importDefault(require("../model/reviewModel"));
const disputeModel_1 = __importDefault(require("../model/disputeModel"));
const moderationEventModel_1 = __importDefault(require("../model/moderationEventModel"));
const contactInquiryModel_1 = __importDefault(require("../model/contactInquiryModel"));
const mainError_1 = require("../../error/mainError");
const enums_1 = require("../../utils/enums");
const notificationService_1 = require("../../utils/notificationService");
const getPlatformAnalytics = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const [totalUsers, totalCustomers, totalProviders, verifiedProviders, pendingVerifications, totalBookings, completedBookings, openDisputes, flaggedEvents, financialSummary,] = yield Promise.all([
            userModel_1.default.countDocuments({ isActive: true }),
            userModel_1.default.countDocuments({ role: enums_1.UserRole.CUSTOMER, isActive: true }),
            userModel_1.default.countDocuments({ role: enums_1.UserRole.PROVIDER, isActive: true }),
            providerProfileModel_1.default.countDocuments({
                verificationStatus: enums_1.VerificationStatus.VERIFIED,
            }),
            providerProfileModel_1.default.countDocuments({
                verificationStatus: enums_1.VerificationStatus.PENDING,
            }),
            bookingModel_1.default.countDocuments(),
            bookingModel_1.default.countDocuments({ bookingStatus: enums_1.BookingStatus.COMPLETED }),
            disputeModel_1.default.countDocuments({
                status: { $in: [enums_1.DisputeStatus.OPEN, enums_1.DisputeStatus.UNDER_REVIEW] },
            }),
            moderationEventModel_1.default.countDocuments({ status: "logged" }),
            bookingModel_1.default.aggregate([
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
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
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
    }
    catch (error) {
        next(error);
    }
});
exports.getPlatformAnalytics = getPlatformAnalytics;
const listAdminUsers = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { role, q } = req.query;
        const filter = {};
        if (role && Object.values(enums_1.UserRole).includes(role)) {
            filter.role = role;
        }
        if (q === null || q === void 0 ? void 0 : q.trim()) {
            const regex = new RegExp(q.trim(), "i");
            filter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }];
        }
        const users = yield userModel_1.default
            .find(filter)
            .select("-passwordHash")
            .sort({ createdAt: -1 })
            .limit(200)
            .lean();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Users retrieved",
            data: users,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listAdminUsers = listAdminUsers;
const updateUserSuspension = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const { isSuspended, suspensionReason, isActive } = req.body;
        if (id === ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId)) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Administrators cannot suspend their own account",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const user = yield userModel_1.default.findById(id).select("-passwordHash");
        if (!user) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "User not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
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
        yield user.save();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: user.isSuspended
                ? "User account suspended"
                : "User account status updated",
            data: user,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.updateUserSuspension = updateUserSuspension;
const listAdminProviders = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { verificationStatus } = req.query;
        const filter = {};
        if (verificationStatus &&
            Object.values(enums_1.VerificationStatus).includes(verificationStatus)) {
            filter.verificationStatus = verificationStatus;
        }
        const providers = yield providerProfileModel_1.default
            .find(filter)
            .populate("userId", "fullName email phone isEmailVerified isSuspended")
            .populate("categoryIds", "name slug")
            .sort({ verificationSubmittedAt: -1, createdAt: -1 })
            .lean();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Providers retrieved",
            data: providers,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listAdminProviders = listAdminProviders;
const reviewProviderVerification = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { status, notes } = req.body;
        if (![
            enums_1.VerificationStatus.VERIFIED,
            enums_1.VerificationStatus.UNVERIFIED,
            enums_1.VerificationStatus.PENDING,
        ].includes(status)) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Invalid verification status",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const provider = yield providerProfileModel_1.default.findById(id);
        if (!provider) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Provider profile not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        provider.verificationStatus = status;
        provider.verificationReviewedAt = new Date();
        if (notes !== undefined)
            provider.verificationNotes = String(notes).trim();
        yield provider.save();
        yield (0, notificationService_1.createAndEmitNotification)({
            userId: provider.userId,
            role: enums_1.UserRole.PROVIDER,
            type: enums_1.NotificationType.VERIFICATION_UPDATED,
            title: status === enums_1.VerificationStatus.VERIFIED
                ? "Provider verification approved"
                : "Provider verification status updated",
            message: status === enums_1.VerificationStatus.VERIFIED
                ? "Congratulations! Your Pixora creator profile now displays the Verified badge."
                : `Your verification status was updated to ${status}.${notes ? ` Note: ${notes}` : ""}`,
        });
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: `Provider verification updated to ${status}`,
            data: provider,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.reviewProviderVerification = reviewProviderVerification;
const listAdminPortfolios = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const items = yield portfolioItemModel_1.default
            .find()
            .populate("providerId", "businessName city state")
            .populate("categoryId", "name")
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Portfolio items retrieved",
            data: items,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listAdminPortfolios = listAdminPortfolios;
const deleteAdminPortfolioItem = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const item = yield portfolioItemModel_1.default.findByIdAndDelete(id);
        if (!item) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Portfolio item not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Portfolio item removed by administrator",
        });
    }
    catch (error) {
        next(error);
    }
});
exports.deleteAdminPortfolioItem = deleteAdminPortfolioItem;
const listAdminReviews = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const reviews = yield reviewModel_1.default
            .find()
            .populate("customerId", "fullName email")
            .populate("providerId", "businessName")
            .populate("bookingId", "bookingReference")
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Reviews retrieved",
            data: reviews,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listAdminReviews = listAdminReviews;
const deleteAdminReview = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const review = yield reviewModel_1.default.findByIdAndDelete(id);
        if (!review) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Review not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const stats = yield reviewModel_1.default.aggregate([
            { $match: { providerId: review.providerId } },
            {
                $group: {
                    _id: "$providerId",
                    avgRating: { $avg: "$overallRating" },
                    count: { $sum: 1 },
                },
            },
        ]);
        yield providerProfileModel_1.default.findByIdAndUpdate(review.providerId, {
            $set: {
                ratingAverage: stats[0] ? Number(stats[0].avgRating.toFixed(2)) : 0,
                ratingCount: stats[0] ? stats[0].count : 0,
            },
        });
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Review deleted and provider rating recalculated",
        });
    }
    catch (error) {
        next(error);
    }
});
exports.deleteAdminReview = deleteAdminReview;
const listAdminDisputes = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const disputes = yield disputeModel_1.default
            .find()
            .populate("bookingId", "bookingReference bookingStatus paymentStatus agreedPrice")
            .populate("raisedBy", "fullName email role")
            .populate("customerId", "fullName email")
            .populate("providerId", "businessName")
            .sort({ createdAt: -1 })
            .lean();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Disputes retrieved",
            data: disputes,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listAdminDisputes = listAdminDisputes;
const resolveDispute = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const { status, adminNotes } = req.body;
        if (!Object.values(enums_1.DisputeStatus).includes(status)) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Invalid dispute status",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const dispute = yield disputeModel_1.default.findById(id);
        if (!dispute) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Dispute not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        dispute.status = status;
        if (adminNotes !== undefined)
            dispute.adminNotes = String(adminNotes).trim();
        if ([
            enums_1.DisputeStatus.RESOLVED_REFUND,
            enums_1.DisputeStatus.RESOLVED_RELEASE,
            enums_1.DisputeStatus.DISMISSED,
        ].includes(status)) {
            dispute.resolvedBy = new mongoose_1.default.Types.ObjectId((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId);
            dispute.resolvedAt = new Date();
        }
        yield dispute.save();
        if (status === enums_1.DisputeStatus.RESOLVED_RELEASE) {
            yield bookingModel_1.default.findByIdAndUpdate(dispute.bookingId, {
                $set: { bookingStatus: enums_1.BookingStatus.COMPLETED },
            });
        }
        else if (status === enums_1.DisputeStatus.RESOLVED_REFUND) {
            yield bookingModel_1.default.findByIdAndUpdate(dispute.bookingId, {
                $set: { bookingStatus: enums_1.BookingStatus.CANCELLED },
            });
        }
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Dispute updated successfully",
            data: dispute,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.resolveDispute = resolveDispute;
const listModerationEvents = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const events = yield moderationEventModel_1.default
            .find()
            .populate("userId", "fullName email role")
            .populate("bookingId", "bookingReference")
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Moderation events retrieved",
            data: events,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listModerationEvents = listModerationEvents;
const updateModerationEvent = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const { status, notes } = req.body;
        if (!["logged", "reviewed", "dismissed"].includes(status)) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Invalid moderation status",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const evt = yield moderationEventModel_1.default.findByIdAndUpdate(id, {
            $set: {
                status,
                notes: notes ? String(notes).trim() : undefined,
                reviewedBy: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId,
            },
        }, { new: true });
        if (!evt) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Moderation event not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Moderation event updated",
            data: evt,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.updateModerationEvent = updateModerationEvent;
const listAdminInquiries = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const inquiries = yield contactInquiryModel_1.default
            .find()
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Support inquiries retrieved",
            data: inquiries,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listAdminInquiries = listAdminInquiries;
const authorizeSecuredRelease = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { bookingId } = req.params;
        if (!((_a = process.env.PAYSTACK_SECRET_KEY) === null || _a === void 0 ? void 0 : _a.trim())) {
            return void res.status(503).json({
                success: false,
                status: 503,
                configured: false,
                message: "Cannot execute live payout release without configured payment-provider credentials and approved settlement configuration.",
            });
        }
        const booking = yield bookingModel_1.default.findOne({
            _id: bookingId,
            paymentMethod: enums_1.PaymentMethod.PIXORA_SECURED,
            bookingStatus: enums_1.BookingStatus.COMPLETED,
            amountHeldMinor: { $gt: 0 },
            amountReleasedMinor: 0,
        });
        if (!booking) {
            return next(new mainError_1.mainError({
                name: "Release Ineligible",
                message: "Booking is ineligible for release or funds were already released",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const releaseAmountMinor = Math.min(booking.amountHeldMinor, booking.providerNetMinor);
        const tx = yield paymentTransactionModel_1.default.create({
            bookingId: booking._id,
            bookingReference: booking.bookingReference,
            customerId: booking.customerId,
            providerId: booking.providerId,
            paymentMethod: enums_1.PaymentMethod.PIXORA_SECURED,
            type: enums_1.TransactionType.PAYOUT_RELEASE,
            status: enums_1.TransactionStatus.RELEASED,
            currency: booking.currency,
            amountMinor: releaseAmountMinor,
            serviceAmountMinor: booking.agreedPriceMinor,
            customerFeeMinor: booking.customerFeeMinor,
            providerCommissionMinor: booking.providerCommissionMinor,
            idempotencyKey: `release-${booking._id}`,
            confirmedBy: new mongoose_1.default.Types.ObjectId((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId),
            releasedAt: new Date(),
            notes: "Authorized payout release by administrator",
        });
        booking.amountHeldMinor = 0;
        booking.amountReleasedMinor = releaseAmountMinor;
        booking.paymentStatus = enums_1.PaymentStatus.RELEASED;
        booking.payoutStatus = enums_1.PayoutStatus.PAID;
        yield booking.save();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Secured funds release recorded",
            data: { booking, transaction: tx },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.authorizeSecuredRelease = authorizeSecuredRelease;
