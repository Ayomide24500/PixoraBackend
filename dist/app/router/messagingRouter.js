"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const messagingController_1 = require("../controller/messagingController");
const authMiddleware_1 = require("../../middlewares/authMiddleware");
const idValidationMiddleware_1 = require("../../middlewares/idValidationMiddleware");
const router = (0, express_1.Router)();
router
    .route("/conversations")
    .get(authMiddleware_1.protect, messagingController_1.listConversations)
    .post(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, messagingController_1.startOrGetConversation);
router
    .route("/conversations/:conversationId/messages")
    .get(authMiddleware_1.protect, (0, idValidationMiddleware_1.validateObjectIdParam)("conversationId"), messagingController_1.getConversationMessages)
    .post(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, (0, idValidationMiddleware_1.validateObjectIdParam)("conversationId"), messagingController_1.sendMessage);
exports.default = router;
