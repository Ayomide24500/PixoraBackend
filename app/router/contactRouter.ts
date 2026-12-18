import { Router } from "express";
import { submitContactInquiry } from "../controller/contactController";
import { strictLimiter } from "../../middlewares/rateLimiters";

const router = Router();

router.route("/").post(strictLimiter, submitContactInquiry);

export default router;
