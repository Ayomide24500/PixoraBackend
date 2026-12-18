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
exports.changePassword = exports.resetPassword = exports.forgotPassword = exports.resendVerificationEmail = exports.verifyEmail = exports.updateCurrentUserProfile = exports.getCurrentUser = exports.logoutUser = exports.loginUser = exports.registerUser = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const userModel_1 = __importDefault(require("../model/userModel"));
const providerProfileModel_1 = __importDefault(require("../model/providerProfileModel"));
const emailVerificationTokenModel_1 = __importDefault(require("../model/emailVerificationTokenModel"));
const passwordResetRequestModel_1 = __importDefault(require("../model/passwordResetRequestModel"));
const mainError_1 = require("../../error/mainError");
const enums_1 = require("../../utils/enums");
const helperFunctions_1 = require("../../utils/helperFunctions");
const authMiddleware_1 = require("../../middlewares/authMiddleware");
const emailService_1 = require("../../utils/emailService");
const EMAIL_VERIFY_TTL_MINUTES = 30;
const PASSWORD_RESET_TTL_MINUTES = 30;
const sanitizeUser = (user) => ({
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
const issueVerificationToken = (user) => __awaiter(void 0, void 0, void 0, function* () {
    yield emailVerificationTokenModel_1.default.updateMany({ userId: user._id, isUsed: false }, { $set: { isUsed: true, usedAt: new Date() } });
    const otpCode = (0, helperFunctions_1.generateOtpCode)();
    const rawToken = (0, helperFunctions_1.generateSecureToken)(24);
    const expiresAt = new Date(Date.now() + EMAIL_VERIFY_TTL_MINUTES * 60 * 1000);
    yield emailVerificationTokenModel_1.default.create({
        userId: user._id,
        email: user.email,
        otpHash: (0, helperFunctions_1.hashToken)(otpCode),
        tokenHash: (0, helperFunctions_1.hashToken)(rawToken),
        expiresAt,
    });
    const emailResult = yield (0, emailService_1.sendVerificationEmail)({
        email: user.email,
        fullName: user.fullName,
        otpCode,
        rawToken,
        expiresInMinutes: EMAIL_VERIFY_TTL_MINUTES,
    });
    return { emailResult };
});
const registerUser = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { fullName, email, password, phone, role, location } = req.body;
        if (!fullName || !email || !password) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Full name, email, and password are required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (String(password).length < 8) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Password must be at least 8 characters long",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const assignedRole = role === enums_1.UserRole.PROVIDER ? enums_1.UserRole.PROVIDER : enums_1.UserRole.CUSTOMER;
        const normalizedEmail = String(email).trim().toLowerCase();
        const existingEmail = yield userModel_1.default.findOne({ email: normalizedEmail });
        if (existingEmail) {
            return next(new mainError_1.mainError({
                name: "Conflict Error",
                message: "An account with this email already exists",
                status: enums_1.Http.Conflict,
                success: false,
            }));
        }
        const cleanedPhone = phone ? String(phone).trim() : undefined;
        if (cleanedPhone) {
            const existingPhone = yield userModel_1.default.findOne({ phone: cleanedPhone });
            if (existingPhone) {
                return next(new mainError_1.mainError({
                    name: "Conflict Error",
                    message: "An account with this phone number already exists",
                    status: enums_1.Http.Conflict,
                    success: false,
                }));
            }
        }
        const passwordHash = yield bcrypt_1.default.hash(String(password), 12);
        const createdUser = yield userModel_1.default.create({
            fullName: String(fullName).trim(),
            email: normalizedEmail,
            phone: cleanedPhone || undefined,
            passwordHash,
            role: assignedRole,
            location: location ? String(location).trim() : "Lagos, Nigeria",
            isEmailVerified: false,
        });
        let providerProfile = null;
        if (assignedRole === enums_1.UserRole.PROVIDER) {
            providerProfile = yield providerProfileModel_1.default.create({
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
        const { emailResult } = yield issueVerificationToken(createdUser);
        const token = (0, authMiddleware_1.signAuthToken)({
            userId: String(createdUser._id),
            role: createdUser.role,
            email: createdUser.email,
        });
        (0, authMiddleware_1.setAuthCookie)(res, token);
        return void res.status(enums_1.Http.Created).json({
            success: true,
            status: enums_1.Http.Created,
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
    }
    catch (error) {
        next(error);
    }
});
exports.registerUser = registerUser;
const loginUser = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Email and password are required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const normalizedEmail = String(email).trim().toLowerCase();
        const user = yield userModel_1.default.findOne({ email: normalizedEmail });
        if (!user) {
            return next(new mainError_1.mainError({
                name: "Authentication Error",
                message: "Invalid email or password",
                status: enums_1.Http.Unauthorized,
                success: false,
            }));
        }
        if (!user.isActive) {
            return next(new mainError_1.mainError({
                name: "Authentication Error",
                message: "This account is deactivated",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        if (user.isSuspended) {
            return next(new mainError_1.mainError({
                name: "Account Suspended",
                message: user.suspensionReason
                    ? `Your account is suspended: ${user.suspensionReason}`
                    : "Your account has been suspended",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        const passwordMatches = yield bcrypt_1.default.compare(String(password), user.passwordHash);
        if (!passwordMatches) {
            return next(new mainError_1.mainError({
                name: "Authentication Error",
                message: "Invalid email or password",
                status: enums_1.Http.Unauthorized,
                success: false,
            }));
        }
        user.lastLoginAt = new Date();
        yield user.save();
        const providerProfile = user.role === enums_1.UserRole.PROVIDER
            ? yield providerProfileModel_1.default
                .findOne({ userId: user._id })
                .populate("categoryIds", "name slug")
            : null;
        const token = (0, authMiddleware_1.signAuthToken)({
            userId: String(user._id),
            role: user.role,
            email: user.email,
        });
        (0, authMiddleware_1.setAuthCookie)(res, token);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Signed in successfully",
            data: {
                user: sanitizeUser(user),
                providerProfile,
                token,
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.loginUser = loginUser;
const logoutUser = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        (0, authMiddleware_1.clearAuthCookie)(res);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Signed out successfully",
        });
    }
    catch (error) {
        next(error);
    }
});
exports.logoutUser = logoutUser;
const getCurrentUser = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const user = yield userModel_1.default
            .findById((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId)
            .select("-passwordHash");
        if (!user) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "User not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const providerProfile = user.role === enums_1.UserRole.PROVIDER
            ? yield providerProfileModel_1.default
                .findOne({ userId: user._id })
                .populate("categoryIds", "name slug")
            : null;
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "User profile retrieved",
            data: {
                user: sanitizeUser(user),
                providerProfile,
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.getCurrentUser = getCurrentUser;
const updateCurrentUserProfile = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const user = yield userModel_1.default.findById((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId);
        if (!user) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "User not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const { fullName, phone, location, preferredCategories, budgetPreference, avatarUrl, } = req.body;
        if (fullName !== undefined)
            user.fullName = String(fullName).trim();
        if (phone !== undefined) {
            const cleaned = String(phone).trim();
            if (cleaned && cleaned !== user.phone) {
                const dup = yield userModel_1.default.findOne({
                    phone: cleaned,
                    _id: { $ne: user._id },
                });
                if (dup) {
                    return next(new mainError_1.mainError({
                        name: "Conflict Error",
                        message: "Phone number is already in use",
                        status: enums_1.Http.Conflict,
                        success: false,
                    }));
                }
            }
            user.phone = cleaned || undefined;
        }
        if (location !== undefined)
            user.location = String(location).trim();
        if (Array.isArray(preferredCategories)) {
            user.preferredCategories = preferredCategories.map((c) => String(c));
        }
        if (budgetPreference !== undefined) {
            user.budgetPreference = String(budgetPreference).trim();
        }
        if (avatarUrl !== undefined)
            user.avatarUrl = String(avatarUrl).trim();
        yield user.save();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Profile updated successfully",
            data: {
                user: sanitizeUser(user),
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.updateCurrentUserProfile = updateCurrentUserProfile;
const verifyEmail = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email, otp, token } = req.body;
        if (!token && (!email || !otp)) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Provide either a verification token or email and 6-digit OTP",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        let record = null;
        if (token) {
            const hashed = (0, helperFunctions_1.hashToken)(String(token).trim());
            record = yield emailVerificationTokenModel_1.default.findOne({
                tokenHash: hashed,
                isUsed: false,
            });
        }
        else {
            const normalizedEmail = String(email).trim().toLowerCase();
            record = yield emailVerificationTokenModel_1.default
                .findOne({
                email: normalizedEmail,
                isUsed: false,
            })
                .sort({ createdAt: -1 });
        }
        if (!record) {
            return next(new mainError_1.mainError({
                name: "Verification Error",
                message: "Invalid or already used verification code",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (record.expiresAt.getTime() < Date.now()) {
            record.isUsed = true;
            yield record.save();
            return next(new mainError_1.mainError({
                name: "Verification Expired",
                message: "Verification code has expired. Please request a new one.",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (!token) {
            if (record.attempts >= 5) {
                record.isUsed = true;
                yield record.save();
                return next(new mainError_1.mainError({
                    name: "Too Many Attempts",
                    message: "Maximum verification attempts exceeded. Please request a new code.",
                    status: enums_1.Http.Too_Many_Requests,
                    success: false,
                }));
            }
            if ((0, helperFunctions_1.hashToken)(String(otp).trim()) !== record.otpHash) {
                record.attempts += 1;
                yield record.save();
                return next(new mainError_1.mainError({
                    name: "Verification Error",
                    message: "Incorrect verification code",
                    status: enums_1.Http.Bad_Request,
                    success: false,
                }));
            }
        }
        record.isUsed = true;
        record.usedAt = new Date();
        yield record.save();
        const user = yield userModel_1.default.findByIdAndUpdate(record.userId, { $set: { isEmailVerified: true, emailVerifiedAt: new Date() } }, { new: true });
        if (!user) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "User account not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Email verified successfully",
            data: {
                user: sanitizeUser(user),
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.verifyEmail = verifyEmail;
const resendVerificationEmail = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { email } = req.body;
        const targetEmail = (email || ((_a = req.user) === null || _a === void 0 ? void 0 : _a.email) || "")
            .toString()
            .trim()
            .toLowerCase();
        if (!targetEmail) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Email address is required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const user = yield userModel_1.default.findOne({ email: targetEmail });
        if (!user) {
            return void res.status(enums_1.Http.Ok).json({
                success: true,
                status: enums_1.Http.Ok,
                message: "If an unverified account exists for this email, a new verification code has been sent.",
            });
        }
        if (user.isEmailVerified) {
            return void res.status(enums_1.Http.Ok).json({
                success: true,
                status: enums_1.Http.Ok,
                message: "This email address is already verified.",
            });
        }
        const { emailResult } = yield issueVerificationToken(user);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: emailResult.sent
                ? "Verification code resent to your email."
                : "Verification token regenerated (email provider not configured on server yet).",
            data: {
                emailDispatched: emailResult.sent,
                emailConfigured: emailResult.configured,
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.resendVerificationEmail = resendVerificationEmail;
const forgotPassword = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email } = req.body;
        if (!email) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Email address is required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const normalizedEmail = String(email).trim().toLowerCase();
        const user = yield userModel_1.default.findOne({ email: normalizedEmail });
        if (user && user.isActive) {
            yield passwordResetRequestModel_1.default.updateMany({ userId: user._id, isUsed: false }, { $set: { isUsed: true, usedAt: new Date() } });
            const rawToken = (0, helperFunctions_1.generateSecureToken)(32);
            const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000);
            yield passwordResetRequestModel_1.default.create({
                userId: user._id,
                email: user.email,
                tokenHash: (0, helperFunctions_1.hashToken)(rawToken),
                expiresAt,
            });
            yield (0, emailService_1.sendPasswordResetEmail)({
                email: user.email,
                fullName: user.fullName,
                rawToken,
                expiresInMinutes: PASSWORD_RESET_TTL_MINUTES,
            });
        }
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "If an account exists for that email, a password reset link has been sent.",
        });
    }
    catch (error) {
        next(error);
    }
});
exports.forgotPassword = forgotPassword;
const resetPassword = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { token, newPassword } = req.body;
        if (!token || !newPassword) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Reset token and new password are required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (String(newPassword).length < 8) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "New password must be at least 8 characters long",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const record = yield passwordResetRequestModel_1.default.findOne({
            tokenHash: (0, helperFunctions_1.hashToken)(String(token).trim()),
            isUsed: false,
        });
        if (!record || record.expiresAt.getTime() < Date.now()) {
            return next(new mainError_1.mainError({
                name: "Invalid Token",
                message: "Password reset link is invalid or has expired",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const passwordHash = yield bcrypt_1.default.hash(String(newPassword), 12);
        yield userModel_1.default.findByIdAndUpdate(record.userId, {
            $set: { passwordHash, passwordChangedAt: new Date() },
        });
        record.isUsed = true;
        record.usedAt = new Date();
        yield record.save();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Password reset successfully. You can now sign in.",
        });
    }
    catch (error) {
        next(error);
    }
});
exports.resetPassword = resetPassword;
const changePassword = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Current password and new password are required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (String(newPassword).length < 8) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "New password must be at least 8 characters long",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const user = yield userModel_1.default.findById((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId);
        if (!user) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "User not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const matches = yield bcrypt_1.default.compare(String(currentPassword), user.passwordHash);
        if (!matches) {
            return next(new mainError_1.mainError({
                name: "Authentication Error",
                message: "Current password is incorrect",
                status: enums_1.Http.Unauthorized,
                success: false,
            }));
        }
        user.passwordHash = yield bcrypt_1.default.hash(String(newPassword), 12);
        user.passwordChangedAt = new Date();
        yield user.save();
        const token = (0, authMiddleware_1.signAuthToken)({
            userId: String(user._id),
            role: user.role,
            email: user.email,
        });
        (0, authMiddleware_1.setAuthCookie)(res, token);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Password updated successfully",
            data: { token },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.changePassword = changePassword;
