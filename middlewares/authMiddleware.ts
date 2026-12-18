import { NextFunction, Response } from "express";
import jwt from "jsonwebtoken";
import userModel from "../app/model/userModel";
import { mainError } from "../error/mainError";
import { Http, UserRole } from "../utils/enums";
import { AuthenticatedRequest, IJwtPayload } from "../utils/interfaces";

export const TOKEN_COOKIE_NAME = "pixora_token";

const extractToken = (req: AuthenticatedRequest): string | null => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies[TOKEN_COOKIE_NAME]) {
    return String(req.cookies[TOKEN_COOKIE_NAME]);
  }
  return null;
};

export const signAuthToken = (payload: IJwtPayload): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not configured");
  }
  return jwt.sign(payload, secret, { expiresIn: "7d" });
};

export const setAuthCookie = (res: Response, token: string) => {
  const isProd = process.env.NODE_ENV === "production";
  res.cookie(TOKEN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
    // Keep the cross-site session available in browsers that partition third-party cookies.
    partitioned: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

export const clearAuthCookie = (res: Response) => {
  const isProd = process.env.NODE_ENV === "production";
  res.clearCookie(TOKEN_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
    partitioned: isProd,
  });
};

export const protect = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(
        new mainError({
          name: "Authentication Error",
          message: "Please sign in to access this resource",
          status: Http.Unauthorized,
          success: false,
        }),
      );
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return next(
        new mainError({
          name: "Configuration Error",
          message: "Server authentication secret is not configured",
          status: Http.Server_Error,
          success: false,
        }),
      );
    }

    const decoded = jwt.verify(token, secret) as IJwtPayload & { iat?: number };
    const user = await userModel
      .findById(decoded.userId)
      .select("-passwordHash")
      .lean();

    if (!user || !user.isActive) {
      return next(
        new mainError({
          name: "Authentication Error",
          message: "Account not found or deactivated",
          status: Http.Unauthorized,
          success: false,
        }),
      );
    }

    if (user.isSuspended) {
      return next(
        new mainError({
          name: "Account Suspended",
          message: user.suspensionReason
            ? `Your account is suspended: ${user.suspensionReason}`
            : "Your account has been suspended. Contact support.",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }

    if (
      user.passwordChangedAt &&
      decoded.iat &&
      Math.floor(new Date(user.passwordChangedAt).getTime() / 1000) >
        decoded.iat
    ) {
      return next(
        new mainError({
          name: "Authentication Error",
          message: "Password was recently changed. Please sign in again.",
          status: Http.Unauthorized,
          success: false,
        }),
      );
    }

    req.user = {
      userId: String(user._id),
      role: user.role,
      email: user.email,
      fullName: user.fullName,
      isEmailVerified: user.isEmailVerified,
      isActive: user.isActive,
    };

    next();
  } catch (error) {
    next(error);
  }
};

export const optionalAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = extractToken(req);
    if (!token || !process.env.JWT_SECRET) {
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET) as IJwtPayload;
    const user = await userModel
      .findById(decoded.userId)
      .select("-passwordHash")
      .lean();

    if (user && user.isActive && !user.isSuspended) {
      req.user = {
        userId: String(user._id),
        role: user.role,
        email: user.email,
        fullName: user.fullName,
        isEmailVerified: user.isEmailVerified,
        isActive: user.isActive,
      };
    }
    next();
  } catch {
    next();
  }
};

export const requireRole =
  (...roles: UserRole[]) =>
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(
        new mainError({
          name: "Authentication Error",
          message: "Authentication required",
          status: Http.Unauthorized,
          success: false,
        }),
      );
    }

    if (!roles.includes(req.user.role)) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "You do not have permission to perform this action",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }

    next();
  };

export const requireVerifiedEmail = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => {
  if (!req.user) {
    return next(
      new mainError({
        name: "Authentication Error",
        message: "Authentication required",
        status: Http.Unauthorized,
        success: false,
      }),
    );
  }

  if (!req.user.isEmailVerified) {
    return next(
      new mainError({
        name: "Email Verification Required",
        message: "Please verify your email address before performing this action",
        status: Http.Forbidden,
        success: false,
      }),
    );
  }

  next();
};
