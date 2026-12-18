import { Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import userModel from "../model/userModel";
import providerProfileModel from "../model/providerProfileModel";
import emailVerificationTokenModel from "../model/emailVerificationTokenModel";
import passwordResetRequestModel from "../model/passwordResetRequestModel";
import { mainError } from "../../error/mainError";
import { Http, UserRole } from "../../utils/enums";
import { AuthenticatedRequest } from "../../utils/interfaces";
import {
  generateOtpCode,
  generateSecureToken,
  hashToken,
} from "../../utils/helperFunctions";
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} from "../../middlewares/authMiddleware";
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "../../utils/emailService";

const EMAIL_VERIFY_TTL_MINUTES = 30;
const PASSWORD_RESET_TTL_MINUTES = 30;

const sanitizeUser = (user: any) => ({
  _id: user._id,
  id: String(user._id),
  fullName: user.fullName,
  email: user.email,
  phone: user.phone,
  role: user.role,
  avatarUrl: user.avatarUrl,
  location: user.location,
  preferredCategories: user.preferredCategories || [],
  budgetPreference: user.budgetPreference,
  isEmailVerified: Boolean(user.isEmailVerified),
  isPhoneVerified: Boolean(user.isPhoneVerified),
  isActive: Boolean(user.isActive),
  isSuspended: Boolean(user.isSuspended),
  lastLoginAt: user.lastLoginAt,
  createdAt: user.createdAt,
});

const issueVerificationToken = async (user: any) => {
  await emailVerificationTokenModel.updateMany(
    { userId: user._id, isUsed: false },
    { $set: { isUsed: true, usedAt: new Date() } },
  );

  const otpCode = generateOtpCode();
  const rawToken = generateSecureToken(24);
  const expiresAt = new Date(Date.now() + EMAIL_VERIFY_TTL_MINUTES * 60 * 1000);

  await emailVerificationTokenModel.create({
    userId: user._id,
    email: user.email,
    otpHash: hashToken(otpCode),
    tokenHash: hashToken(rawToken),
    expiresAt,
  });

  const emailResult = await sendVerificationEmail({
    email: user.email,
    fullName: user.fullName,
    otpCode,
    rawToken,
    expiresInMinutes: EMAIL_VERIFY_TTL_MINUTES,
  });

  return { emailResult };
};

export const registerUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { fullName, email, password, phone, role, location } = req.body;
    if (!fullName || !email || !password) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Full name, email, and password are required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (String(password).length < 8) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Password must be at least 8 characters long",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const assignedRole: UserRole =
      role === UserRole.PROVIDER ? UserRole.PROVIDER : UserRole.CUSTOMER;
    const normalizedEmail = String(email).trim().toLowerCase();
    const existingEmail = await userModel.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return next(
        new mainError({
          name: "Conflict Error",
          message: "An account with this email already exists",
          status: Http.Conflict,
          success: false,
        }),
      );
    }
    const cleanedPhone = phone ? String(phone).trim() : undefined;
    if (cleanedPhone) {
      const existingPhone = await userModel.findOne({ phone: cleanedPhone });
      if (existingPhone) {
        return next(
          new mainError({
            name: "Conflict Error",
            message: "An account with this phone number already exists",
            status: Http.Conflict,
            success: false,
          }),
        );
      }
    }
    const passwordHash = await bcrypt.hash(String(password), 12);
    const createdUser = await userModel.create({
      fullName: String(fullName).trim(),
      email: normalizedEmail,
      phone: cleanedPhone || undefined,
      passwordHash,
      role: assignedRole,
      location: location ? String(location).trim() : "Lagos, Nigeria",
      isEmailVerified: false,
    });
    let providerProfile = null;
    if (assignedRole === UserRole.PROVIDER) {
      providerProfile = await providerProfileModel.create({
        userId: createdUser._id,
        businessName: String(fullName).trim(),
        country: "Nigeria",
        state: "Lagos",
        city: "Lagos",
        priceRangeMin: 0,
        priceRangeMax: 0,
        currency: "NGN",
      });
    }
    const { emailResult } = await issueVerificationToken(createdUser);
    
    const token = signAuthToken({
      userId: String(createdUser._id),
      role: createdUser.role,
      email: createdUser.email,
    });
    setAuthCookie(res, token);
    return void res.status(Http.Created).json({
      success: true,
      status: Http.Created,
      message: emailResult.sent
        ? "Account created. Please check your email for your verification code."
        : "Account created. Verification email queued (email provider not configured on server yet).",
      data: {
        user: sanitizeUser(createdUser),
        providerProfile,
        token,
        emailDispatched: emailResult.sent,
        emailConfigured: emailResult.configured,
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const loginUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Email and password are required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await userModel.findOne({ email: normalizedEmail });
    if (!user) {
      return next(
        new mainError({
          name: "Authentication Error",
          message: "Invalid email or password",
          status: Http.Unauthorized,
          success: false,
        }),
      );
    }
    if (!user.isActive) {
      return next(
        new mainError({
          name: "Authentication Error",
          message: "This account is deactivated",
          status: Http.Forbidden,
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
            : "Your account has been suspended",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    const passwordMatches = await bcrypt.compare(
      String(password),
      user.passwordHash,
    );
    if (!passwordMatches) {
      return next(
        new mainError({
          name: "Authentication Error",
          message: "Invalid email or password",
          status: Http.Unauthorized,
          success: false,
        }),
      );
    }
    user.lastLoginAt = new Date();
    await user.save();
    const providerProfile =
      user.role === UserRole.PROVIDER
        ? await providerProfileModel
            .findOne({ userId: user._id })
            .populate("categoryIds", "name slug")
        : null;
    const token = signAuthToken({
      userId: String(user._id),
      role: user.role,
      email: user.email,
    });
    setAuthCookie(res, token);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Signed in successfully",
      data: {
        user: sanitizeUser(user),
        providerProfile,
        token,
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const logoutUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    clearAuthCookie(res);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Signed out successfully",
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const getCurrentUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userModel
      .findById(req.user?.userId)
      .select("-passwordHash");
    if (!user) {
      return next(
        new mainError({
          name: "Not Found",
          message: "User not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const providerProfile =
      user.role === UserRole.PROVIDER
        ? await providerProfileModel
            .findOne({ userId: user._id })
            .populate("categoryIds", "name slug")
        : null;
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "User profile retrieved",
      data: {
        user: sanitizeUser(user),
        providerProfile,
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const updateCurrentUserProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await userModel.findById(req.user?.userId);
    if (!user) {
      return next(
        new mainError({
          name: "Not Found",
          message: "User not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const {
      fullName,
      phone,
      location,
      preferredCategories,
      budgetPreference,
      avatarUrl,
    } = req.body;
    if (fullName !== undefined) user.fullName = String(fullName).trim();
    if (phone !== undefined) {
      const cleaned = String(phone).trim();
      if (cleaned && cleaned !== user.phone) {
        const dup = await userModel.findOne({
          phone: cleaned,
          _id: { $ne: user._id },
        });
        if (dup) {
          return next(
            new mainError({
              name: "Conflict Error",
              message: "Phone number is already in use",
              status: Http.Conflict,
              success: false,
            }),
          );
        }
      }
      user.phone = cleaned || undefined;
    }
    if (location !== undefined) user.location = String(location).trim();
    if (Array.isArray(preferredCategories)) {
      user.preferredCategories = preferredCategories.map((c) => String(c));
    }
    if (budgetPreference !== undefined) {
      user.budgetPreference = String(budgetPreference).trim();
    }
    if (avatarUrl !== undefined) user.avatarUrl = String(avatarUrl).trim();
    await user.save();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Profile updated successfully",
      data: {
        user: sanitizeUser(user),
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const verifyEmail = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { email, otp, token } = req.body;
    if (!token && (!email || !otp)) {
      return next(
        new mainError({
          name: "Validation Error",
          message:
            "Provide either a verification token or email and 6-digit OTP",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    let record = null;
    if (token) {
      const hashed = hashToken(String(token).trim());
      record = await emailVerificationTokenModel.findOne({
        tokenHash: hashed,
        isUsed: false,
      });
    } else {
      const normalizedEmail = String(email).trim().toLowerCase();
      record = await emailVerificationTokenModel
        .findOne({
          email: normalizedEmail,
          isUsed: false,
        })
        .sort({ createdAt: -1 });
    }
    if (!record) {
      return next(
        new mainError({
          name: "Verification Error",
          message: "Invalid or already used verification code",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (record.expiresAt.getTime() < Date.now()) {
      record.isUsed = true;
      await record.save();
      return next(
        new mainError({
          name: "Verification Expired",
          message: "Verification code has expired. Please request a new one.",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (!token) {
      if (record.attempts >= 5) {
        record.isUsed = true;
        await record.save();
        return next(
          new mainError({
            name: "Too Many Attempts",
            message:
              "Maximum verification attempts exceeded. Please request a new code.",
            status: Http.Too_Many_Requests,
            success: false,
          }),
        );
      }

      if (hashToken(String(otp).trim()) !== record.otpHash) {
        record.attempts += 1;
        await record.save();
        return next(
          new mainError({
            name: "Verification Error",
            message: "Incorrect verification code",
            status: Http.Bad_Request,
            success: false,
          }),
        );
      }
    }
    record.isUsed = true;
    record.usedAt = new Date();
    await record.save();
    const user = await userModel.findByIdAndUpdate(
      record.userId,
      { $set: { isEmailVerified: true, emailVerifiedAt: new Date() } },
      { new: true },
    );
    if (!user) {
      return next(
        new mainError({
          name: "Not Found",
          message: "User account not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Email verified successfully",
      data: {
        user: sanitizeUser(user),
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const resendVerificationEmail = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { email } = req.body;
    const targetEmail = (email || req.user?.email || "")
      .toString()
      .trim()
      .toLowerCase();
    if (!targetEmail) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Email address is required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const user = await userModel.findOne({ email: targetEmail });
    if (!user) {
      return void res.status(Http.Ok).json({
        success: true,
        status: Http.Ok,
        message:
          "If an unverified account exists for this email, a new verification code has been sent.",
      });
    }
    if (user.isEmailVerified) {
      return void res.status(Http.Ok).json({
        success: true,
        status: Http.Ok,
        message: "This email address is already verified.",
      });
    }
    const { emailResult } = await issueVerificationToken(user);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: emailResult.sent
        ? "Verification code resent to your email."
        : "Verification token regenerated (email provider not configured on server yet).",
      data: {
        emailDispatched: emailResult.sent,
        emailConfigured: emailResult.configured,
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { email } = req.body;
    if (!email) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Email address is required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await userModel.findOne({ email: normalizedEmail });
    if (user && user.isActive) {
      await passwordResetRequestModel.updateMany(
        { userId: user._id, isUsed: false },
        { $set: { isUsed: true, usedAt: new Date() } },
      );

      const rawToken = generateSecureToken(32);
      const expiresAt = new Date(
        Date.now() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000,
      );

      await passwordResetRequestModel.create({
        userId: user._id,
        email: user.email,
        tokenHash: hashToken(rawToken),
        expiresAt,
      });

      await sendPasswordResetEmail({
        email: user.email,
        fullName: user.fullName,
        rawToken,
        expiresInMinutes: PASSWORD_RESET_TTL_MINUTES,
      });
    }
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message:
        "If an account exists for that email, a password reset link has been sent.",
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Reset token and new password are required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (String(newPassword).length < 8) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "New password must be at least 8 characters long",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const record = await passwordResetRequestModel.findOne({
      tokenHash: hashToken(String(token).trim()),
      isUsed: false,
    });
    if (!record || record.expiresAt.getTime() < Date.now()) {
      return next(
        new mainError({
          name: "Invalid Token",
          message: "Password reset link is invalid or has expired",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const passwordHash = await bcrypt.hash(String(newPassword), 12);
    await userModel.findByIdAndUpdate(record.userId, {
      $set: { passwordHash, passwordChangedAt: new Date() },
    });
    record.isUsed = true;
    record.usedAt = new Date();
    await record.save();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Password reset successfully. You can now sign in.",
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const changePassword = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Current password and new password are required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (String(newPassword).length < 8) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "New password must be at least 8 characters long",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const user = await userModel.findById(req.user?.userId);
    if (!user) {
      return next(
        new mainError({
          name: "Not Found",
          message: "User not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const matches = await bcrypt.compare(
      String(currentPassword),
      user.passwordHash,
    );
    if (!matches) {
      return next(
        new mainError({
          name: "Authentication Error",
          message: "Current password is incorrect",
          status: Http.Unauthorized,
          success: false,
        }),
      );
    }
    user.passwordHash = await bcrypt.hash(String(newPassword), 12);
    user.passwordChangedAt = new Date();
    await user.save();
    const token = signAuthToken({
      userId: String(user._id),
      role: user.role,
      email: user.email,
    });
    setAuthCookie(res, token);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Password updated successfully",
      data: { token },
    });
  } catch (error: unknown) {
    next(error);
  }
};
