import rateLimit from "express-rate-limit";
import { Http } from "../utils/enums";

export const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: Http.Too_Many_Requests,
    success: false,
    message:
      "Too many attempts from this IP. Please try again after 15 minutes.",
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: Http.Too_Many_Requests,
    success: false,
    message: "Too many authentication requests. Please try again shortly.",
  },
});
