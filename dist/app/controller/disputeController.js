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
exports.listMyDisputes = exports.raiseDispute = void 0;
const bookingModel_1 = __importDefault(require("../model/bookingModel"));
const disputeModel_1 = __importDefault(require("../model/disputeModel"));
const providerProfileModel_1 = __importDefault(require("../model/providerProfileModel"));
const mainError_1 = require("../../error/mainError");
const enums_1 = require("../../utils/enums");
const notificationService_1 = require("../../utils/notificationService");
const raiseDispute = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { bookingId, reason, description, evidenceUrls } = req.body;
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId;
        if (!bookingId || !reason || !description) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Booking ID, reason, and description are required",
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
        const providerUserId = String(((_b = booking.providerId) === null || _b === void 0 ? void 0 : _b.userId) || "");
        const isCustomer = String(booking.customerId) === userId;
        const isProvider = providerUserId === userId;
        if (!isCustomer && !isProvider) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "You are not authorized to dispute this booking",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        if (![
            enums_1.BookingStatus.CONFIRMED,
            enums_1.BookingStatus.IN_PROGRESS,
            enums_1.BookingStatus.AWAITING_COMPLETION,
            enums_1.BookingStatus.COMPLETED,
        ].includes(booking.bookingStatus)) {
            return next(new mainError_1.mainError({
                name: "Dispute Ineligible",
                message: "Disputes can only be opened on active or completed bookings",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const existingOpen = yield disputeModel_1.default
            .findOne({
            bookingId: booking._id,
            status: { $in: [enums_1.DisputeStatus.OPEN, enums_1.DisputeStatus.UNDER_REVIEW] },
        })
            .lean();
        if (existingOpen) {
            return next(new mainError_1.mainError({
                name: "Duplicate Dispute",
                message: "An active dispute already exists for this booking",
                status: enums_1.Http.Conflict,
                success: false,
            }));
        }
        const dispute = yield disputeModel_1.default.create({
            bookingId: booking._id,
            bookingReference: booking.bookingReference,
            raisedBy: userId,
            raisedByRole: req.user.role,
            customerId: booking.customerId,
            providerId: booking.providerId._id,
            reason: String(reason).trim(),
            description: String(description).trim(),
            evidenceUrls: Array.isArray(evidenceUrls)
                ? evidenceUrls.map((u) => String(u).trim()).filter(Boolean)
                : [],
        });
        booking.bookingStatus = enums_1.BookingStatus.DISPUTED;
        yield booking.save();
        const otherUserId = isCustomer
            ? providerUserId
            : String(booking.customerId);
        const otherRole = isCustomer ? enums_1.UserRole.PROVIDER : enums_1.UserRole.CUSTOMER;
        if (otherUserId) {
            yield (0, notificationService_1.createAndEmitNotification)({
                userId: otherUserId,
                role: otherRole,
                type: enums_1.NotificationType.DISPUTE_OPENED,
                title: "Dispute opened",
                message: `A dispute was opened on booking ${booking.bookingReference}: ${dispute.reason}`,
                reference: booking.bookingReference,
                bookingId: booking._id,
            });
        }
        return void res.status(enums_1.Http.Created).json({
            success: true,
            status: enums_1.Http.Created,
            message: "Dispute submitted for review",
            data: dispute,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.raiseDispute = raiseDispute;
const listMyDisputes = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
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
            filter.providerId = profile ? profile._id : null;
        }
        const disputes = yield disputeModel_1.default
            .find(filter)
            .populate("bookingId", "bookingReference serviceDescription agreedPrice")
            .populate("raisedBy", "fullName email role")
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
exports.listMyDisputes = listMyDisputes;
