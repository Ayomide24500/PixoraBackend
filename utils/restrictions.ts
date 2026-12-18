import rateLimit from "express-rate-limit";
import { Http } from "./enums";

export const forgotPasswordLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: {
    status: Http.Too_Many_Requests,
    success: false,
    message: "Too many reset requests. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
