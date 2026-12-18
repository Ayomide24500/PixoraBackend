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
exports.markAllNotificationsRead = exports.markNotificationRead = exports.listMyNotifications = void 0;
const notificationModel_1 = __importDefault(require("../model/notificationModel"));
const mainError_1 = require("../../error/mainError");
const enums_1 = require("../../utils/enums");
const listMyNotifications = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const notifications = yield notificationModel_1.default
            .find({ userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();
        const unreadCount = yield notificationModel_1.default.countDocuments({
            userId: (_b = req.user) === null || _b === void 0 ? void 0 : _b.userId,
            isRead: false,
        });
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Notifications retrieved",
            data: {
                notifications,
                unreadCount,
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listMyNotifications = listMyNotifications;
const markNotificationRead = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const notif = yield notificationModel_1.default.findOneAndUpdate({ _id: id, userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId }, { $set: { isRead: true, readAt: new Date() } }, { new: true });
        if (!notif) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Notification not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Notification marked as read",
            data: notif,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.markNotificationRead = markNotificationRead;
const markAllNotificationsRead = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        yield notificationModel_1.default.updateMany({ userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId, isRead: false }, { $set: { isRead: true, readAt: new Date() } });
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "All notifications marked as read",
        });
    }
    catch (error) {
        next(error);
    }
});
exports.markAllNotificationsRead = markAllNotificationsRead;
