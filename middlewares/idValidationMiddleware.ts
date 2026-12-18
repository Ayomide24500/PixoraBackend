import mongoose from "mongoose";
import { NextFunction, Request, Response } from "express";
import { Http } from "../utils/enums";

export const validateObjectId = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const id = req.params.id;
  if (!id || id === "undefined" || !mongoose.Types.ObjectId.isValid(id)) {
    return res.status(Http.Bad_Request).json({
      success: false,
      status: Http.Bad_Request,
      message: "Invalid ID format provided",
      error: "Invalid ID format provided",
    });
  }
  next();
};

export const validateObjectIdParam =
  (...paramNames: string[]) =>
  (req: Request, res: Response, next: NextFunction) => {
    for (const paramName of paramNames) {
      const value = req.params[paramName];
      if (
        !value ||
        value === "undefined" ||
        !mongoose.Types.ObjectId.isValid(value)
      ) {
        return res.status(Http.Bad_Request).json({
          success: false,
          status: Http.Bad_Request,
          message: `Invalid ${paramName} format provided`,
          error: `Invalid ${paramName} format provided`,
        });
      }
    }
    next();
  };
