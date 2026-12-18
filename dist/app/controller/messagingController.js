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
exports.sendMessage = exports.getConversationMessages = exports.startOrGetConversation = exports.listConversations = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const conversationModel_1 = __importDefault(require("../model/conversationModel"));
const messageModel_1 = __importDefault(require("../model/messageModel"));
const providerProfileModel_1 = __importDefault(require("../model/providerProfileModel"));
const moderationEventModel_1 = __importDefault(require("../model/moderationEventModel"));
const bookingModel_1 = __importDefault(require("../model/bookingModel"));
const mainError_1 = require("../../error/mainError");
const enums_1 = require("../../utils/enums");
const helperFunctions_1 = require("../../utils/helperFunctions");
const socket_1 = require("../../utils/socket");
const notificationService_1 = require("../../utils/notificationService");
const listConversations = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId;
        const filter = ((_b = req.user) === null || _b === void 0 ? void 0 : _b.role) === enums_1.UserRole.ADMIN
            ? {}
            : {
                $or: [{ customerId: userId }, { providerUserId: userId }],
            };
        const conversations = yield conversationModel_1.default
            .find(filter)
            .populate("customerId", "fullName avatarUrl")
            .populate("providerUserId", "fullName avatarUrl")
            .populate("providerProfileId", "businessName city state verificationStatus")
            .populate("bookingId", "bookingReference bookingStatus serviceDescription eventDate")
            .sort({ lastMessageAt: -1, updatedAt: -1 })
            .lean();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Conversations retrieved",
            data: conversations,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listConversations = listConversations;
const startOrGetConversation = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { providerId, bookingId } = req.body;
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId;
        if (!providerId && !bookingId) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "providerId or bookingId is required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        let resolvedCustomerId = userId;
        let resolvedProviderProfileId = providerId;
        let resolvedBookingId = bookingId;
        if (bookingId && mongoose_1.default.Types.ObjectId.isValid(bookingId)) {
            const booking = yield bookingModel_1.default.findById(bookingId).lean();
            if (!booking) {
                return next(new mainError_1.mainError({
                    name: "Not Found",
                    message: "Booking not found",
                    status: enums_1.Http.Bad,
                    success: false,
                }));
            }
            resolvedCustomerId = String(booking.customerId);
            resolvedProviderProfileId = String(booking.providerId);
            resolvedBookingId = String(booking._id);
        }
        const provider = yield providerProfileModel_1.default
            .findById(resolvedProviderProfileId)
            .lean();
        if (!provider) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Provider not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const providerUserId = String(provider.userId);
        if (userId !== resolvedCustomerId &&
            userId !== providerUserId &&
            ((_b = req.user) === null || _b === void 0 ? void 0 : _b.role) !== enums_1.UserRole.ADMIN) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "You are not a participant in this conversation",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        const query = {
            customerId: resolvedCustomerId,
            providerProfileId: provider._id,
            bookingId: resolvedBookingId || null,
        };
        const convo = yield conversationModel_1.default
            .findOneAndUpdate(query, {
            $setOnInsert: {
                customerId: resolvedCustomerId,
                providerProfileId: provider._id,
                providerUserId,
                bookingId: resolvedBookingId || undefined,
            },
        }, { upsert: true, new: true })
            .populate("customerId", "fullName avatarUrl")
            .populate("providerUserId", "fullName avatarUrl")
            .populate("providerProfileId", "businessName city state verificationStatus")
            .populate("bookingId", "bookingReference bookingStatus serviceDescription");
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Conversation ready",
            data: convo,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.startOrGetConversation = startOrGetConversation;
const getConversationMessages = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { conversationId } = req.params;
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId;
        const convo = yield conversationModel_1.default.findById(conversationId);
        if (!convo) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Conversation not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const isCustomer = String(convo.customerId) === userId;
        const isProvider = String(convo.providerUserId) === userId;
        const isAdmin = ((_b = req.user) === null || _b === void 0 ? void 0 : _b.role) === enums_1.UserRole.ADMIN;
        if (!isCustomer && !isProvider && !isAdmin) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "You are not authorized to access this conversation",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        const messages = yield messageModel_1.default
            .find({ conversationId: convo._id })
            .populate("senderId", "fullName avatarUrl role")
            .sort({ createdAt: 1 })
            .lean();
        if (isCustomer && convo.customerUnreadCount > 0) {
            convo.customerUnreadCount = 0;
            yield convo.save();
        }
        else if (isProvider && convo.providerUnreadCount > 0) {
            convo.providerUnreadCount = 0;
            yield convo.save();
        }
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Messages retrieved",
            data: messages,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.getConversationMessages = getConversationMessages;
const sendMessage = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { conversationId } = req.params;
        const { content } = req.body;
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId;
        if (!content || !String(content).trim()) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Message content cannot be empty",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const convo = yield conversationModel_1.default.findById(conversationId);
        if (!convo) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Conversation not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const isCustomer = String(convo.customerId) === userId;
        const isProvider = String(convo.providerUserId) === userId;
        if (!isCustomer && !isProvider) {
            return next(new mainError_1.mainError({
                name: "Authorization Error",
                message: "You are not authorized to send messages in this thread",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        const text = String(content).trim();
        const detection = (0, helperFunctions_1.detectOffPlatformAttempt)(text);
        const message = yield messageModel_1.default.create({
            conversationId: convo._id,
            senderId: userId,
            senderRole: req.user.role,
            content: text,
            isFlagged: detection.flagged,
            flagReasons: detection.flagTypes,
            readBy: [new mongoose_1.default.Types.ObjectId(userId)],
        });
        if (detection.flagged) {
            yield moderationEventModel_1.default.create({
                conversationId: convo._id,
                messageId: message._id,
                bookingId: convo.bookingId,
                userId,
                flagTypes: detection.flagTypes,
                matchedSignals: detection.matchedSignals,
                excerpt: text.slice(0, 280),
            });
        }
        convo.lastMessageText = text.slice(0, 120);
        convo.lastMessageAt = new Date();
        if (isCustomer) {
            convo.providerUnreadCount += 1;
        }
        else {
            convo.customerUnreadCount += 1;
        }
        yield convo.save();
        yield message.populate("senderId", "fullName avatarUrl role");
        (0, socket_1.emitToConversation)(String(convo._id), "message:new", message);
        const recipientUserId = isCustomer
            ? String(convo.providerUserId)
            : String(convo.customerId);
        const recipientRole = isCustomer ? enums_1.UserRole.PROVIDER : enums_1.UserRole.CUSTOMER;
        (0, socket_1.emitToUser)(recipientUserId, "message:new", message);
        yield (0, notificationService_1.createAndEmitNotification)({
            userId: recipientUserId,
            role: recipientRole,
            type: enums_1.NotificationType.NEW_MESSAGE,
            title: `New message from ${(_b = req.user) === null || _b === void 0 ? void 0 : _b.fullName}`,
            message: text.slice(0, 100),
            bookingId: convo.bookingId,
        });
        return void res.status(enums_1.Http.Created).json({
            success: true,
            status: enums_1.Http.Created,
            message: "Message sent",
            data: {
                message,
                safetyNotice: detection.flagged
                    ? "Reminder: Keeping communication and payments on Pixora protects both parties under Pixora booking records."
                    : null,
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.sendMessage = sendMessage;
