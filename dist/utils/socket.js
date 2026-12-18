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
exports.emitToAdmins = exports.emitToConversation = exports.emitToUser = exports.getSocketServer = exports.initSocketServer = void 0;
const socket_io_1 = require("socket.io");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const conversationModel_1 = __importDefault(require("../app/model/conversationModel"));
const userModel_1 = __importDefault(require("../app/model/userModel"));
const enums_1 = require("./enums");
const authMiddleware_1 = require("../middlewares/authMiddleware");
let ioInstance = null;
const parseCookieToken = (cookieHeader) => {
    if (!cookieHeader)
        return null;
    const parts = cookieHeader.split(";");
    for (const part of parts) {
        const [k, ...rest] = part.trim().split("=");
        if (k === authMiddleware_1.TOKEN_COOKIE_NAME) {
            return decodeURIComponent(rest.join("="));
        }
    }
    return null;
};
const initSocketServer = (httpServer, allowedOrigins) => {
    ioInstance = new socket_io_1.Server(httpServer, {
        cors: {
            origin: allowedOrigins,
            credentials: true,
        },
        transports: ["websocket", "polling"],
    });
    ioInstance.use((socket, next) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const authToken = ((_a = socket.handshake.auth) === null || _a === void 0 ? void 0 : _a.token) ||
                parseCookieToken(socket.handshake.headers.cookie);
            if (!authToken || !process.env.JWT_SECRET) {
                return next(new Error("Unauthorized socket connection"));
            }
            const decoded = jsonwebtoken_1.default.verify(authToken, process.env.JWT_SECRET);
            const user = yield userModel_1.default
                .findById(decoded.userId)
                .select("_id role isActive isSuspended")
                .lean();
            if (!user || !user.isActive || user.isSuspended) {
                return next(new Error("Unauthorized user"));
            }
            socket.data.userId = String(user._id);
            socket.data.role = user.role;
            next();
        }
        catch (_b) {
            next(new Error("Invalid authentication token"));
        }
    }));
    ioInstance.on("connection", (socket) => {
        const userId = socket.data.userId;
        const role = socket.data.role;
        socket.join(`user:${userId}`);
        if (role === enums_1.UserRole.ADMIN) {
            socket.join("role:admin");
        }
        socket.on("conversation:join", (conversationId) => __awaiter(void 0, void 0, void 0, function* () {
            try {
                if (!conversationId)
                    return;
                const convo = yield conversationModel_1.default.findById(conversationId).lean();
                if (!convo)
                    return;
                const isParticipant = String(convo.customerId) === userId ||
                    String(convo.providerUserId) === userId ||
                    role === enums_1.UserRole.ADMIN;
                if (isParticipant) {
                    socket.join(`conversation:${conversationId}`);
                }
            }
            catch (_a) {
                // Ignore invalid join requests safely
            }
        }));
        socket.on("conversation:leave", (conversationId) => {
            if (conversationId) {
                socket.leave(`conversation:${conversationId}`);
            }
        });
    });
    return ioInstance;
};
exports.initSocketServer = initSocketServer;
const getSocketServer = () => ioInstance;
exports.getSocketServer = getSocketServer;
const emitToUser = (userId, event, payload) => {
    if (!ioInstance)
        return;
    ioInstance.to(`user:${userId}`).emit(event, payload);
};
exports.emitToUser = emitToUser;
const emitToConversation = (conversationId, event, payload) => {
    if (!ioInstance)
        return;
    ioInstance.to(`conversation:${conversationId}`).emit(event, payload);
};
exports.emitToConversation = emitToConversation;
const emitToAdmins = (event, payload) => {
    if (!ioInstance)
        return;
    ioInstance.to("role:admin").emit(event, payload);
};
exports.emitToAdmins = emitToAdmins;
