import { NextFunction, Request, Response } from "express";
import { mainError } from "./mainError";
import { Http } from "../utils/enums";

const isProd = process.env.NODE_ENV === "production";

const errorBuilder = (err: any, res: Response) => {
  let status = err?.status || Http.Server_Error;
  let name = err?.name || "Server Error";
  let message = err?.message || "An unexpected error occurred";

  // Normalize common Mongoose / JWT / Multer errors cleanly
  if (err?.name === "ValidationError") {
    status = Http.Bad_Request;
    name = "Validation Error";
    const firstError = Object.values(err.errors || {})[0] as any;
    message = firstError?.message || message;
  } else if (err?.name === "CastError") {
    status = Http.Bad_Request;
    name = "Invalid Identifier";
    message = "Invalid resource identifier provided";
  } else if (err?.code === 11000) {
    status = Http.Conflict;
    name = "Duplicate Record";
    const dupField = Object.keys(err.keyPattern || {})[0] || "field";
    message = `A record with this ${dupField} already exists`;
  } else if (err?.name === "JsonWebTokenError") {
    status = Http.Unauthorized;
    name = "Authentication Error";
    message = "Invalid authentication token";
  } else if (err?.name === "TokenExpiredError") {
    status = Http.Unauthorized;
    name = "Token Expired";
    message = "Authentication token has expired";
  } else if (err?.name === "MulterError") {
    status = Http.Bad_Request;
    name = "Upload Error";
  }

  const payload: Record<string, any> = {
    name,
    message:
      isProd && status >= 500
        ? "Internal server error. Please try again later."
        : message,
    success: false,
    status,
  };

  if (!isProd && !(err instanceof mainError)) {
    payload.error = { name: err?.name, message: err?.message };
  }

  res.status(status).json(payload);
};

export const errorHandler = (
  err: mainError | any,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (res.headersSent) {
    return next(err);
  }
  errorBuilder(err, res);
};
