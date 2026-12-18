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
exports.notifyBookingEvent = exports.createAndEmitNotification = void 0;
const notificationModel_1 = __importDefault(require("../app/model/notificationModel"));
const socket_1 = require("./socket");
const createAndEmitNotification = (input) => __awaiter(void 0, void 0, void 0, function* () {
    const doc = yield notificationModel_1.default.create({
        userId: input.userId,
        role: input.role,
        type: input.type,
        title: input.title,
        message: input.message,
        reference: input.reference,
        bookingId: input.bookingId,
    });
    (0, socket_1.emitToUser)(String(input.userId), "notification:new", doc);
    return doc;
});
exports.createAndEmitNotification = createAndEmitNotification;
const notifyBookingEvent = (userId, event, payload) => __awaiter(void 0, void 0, void 0, function* () {
    (0, socket_1.emitToUser)(String(userId), event, payload);
    (0, socket_1.emitToAdmins)(event, payload);
});
exports.notifyBookingEvent = notifyBookingEvent;
