import { Router } from "express";
import {
  getConversationMessages,
  listConversations,
  sendMessage,
  startOrGetConversation,
} from "../controller/messagingController";
import {
  protect,
  requireVerifiedEmail,
} from "../../middlewares/authMiddleware";
import { validateObjectIdParam } from "../../middlewares/idValidationMiddleware";

const router = Router();

router
  .route("/conversations")
  .get(protect, listConversations)
  .post(protect, requireVerifiedEmail, startOrGetConversation);

router
  .route("/conversations/:conversationId/messages")
  .get(
    protect,
    validateObjectIdParam("conversationId"),
    getConversationMessages,
  )
  .post(
    protect,
    requireVerifiedEmail,
    validateObjectIdParam("conversationId"),
    sendMessage,
  );

export default router;
