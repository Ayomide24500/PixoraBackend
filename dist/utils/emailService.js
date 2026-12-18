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
exports.sendBookingNotificationEmail = exports.sendPasswordResetEmail = exports.sendVerificationEmail = void 0;
const path_1 = __importDefault(require("path"));
const ejs_1 = __importDefault(require("ejs"));
const resend_1 = require("resend");
const getFrontendBaseUrl = () => {
    const isProd = process.env.NODE_ENV === "production";
    if (isProd) {
        return (process.env.FRONTEND_URL ||
            process.env.APP_URL_DEPLOY ||
            "http://localhost:5173").replace(/\/+$/, "");
    }
    return (process.env.FRONTEND_URL ||
        process.env.APP_URL ||
        "http://localhost:5173").replace(/\/+$/, "");
};
const getFromAddress = () => {
    return process.env.EMAIL_FROM || "Pixora <noreply@pixora.ng>";
};
const sendHtmlEmail = (params) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d;
    const resendKey = (_a = process.env.RESEND_API_KEY) === null || _a === void 0 ? void 0 : _a.trim();
    const smtpHost = (_b = process.env.SMTP_HOST) === null || _b === void 0 ? void 0 : _b.trim();
    const smtpUser = (_c = process.env.SMTP_USER) === null || _c === void 0 ? void 0 : _c.trim();
    const smtpPass = (_d = process.env.SMTP_PASS) === null || _d === void 0 ? void 0 : _d.trim();
    if (resendKey) {
        try {
            const resend = new resend_1.Resend(resendKey);
            const { error } = yield resend.emails.send({
                from: getFromAddress(),
                to: params.to,
                subject: params.subject,
                html: params.html,
            });
            if (error) {
                console.error("[EmailService] Resend dispatch error:", error.message);
                return {
                    sent: false,
                    configured: true,
                    provider: "resend",
                    reason: error.message,
                };
            }
            return { sent: true, configured: true, provider: "resend" };
        }
        catch (error) {
            console.error("[EmailService] Resend exception:", error === null || error === void 0 ? void 0 : error.message);
            return {
                sent: false,
                configured: true,
                provider: "resend",
                reason: (error === null || error === void 0 ? void 0 : error.message) || "Resend error",
            };
        }
    }
    if (smtpHost && smtpUser && smtpPass) {
        try {
            const nodemailer = yield import("nodemailer");
            const port = Number(process.env.SMTP_PORT || 587);
            const transporter = nodemailer.createTransport({
                host: smtpHost,
                port,
                secure: port === 465,
                auth: {
                    user: smtpUser,
                    pass: smtpPass,
                },
            });
            yield transporter.sendMail({
                from: getFromAddress(),
                to: params.to,
                subject: params.subject,
                html: params.html,
            });
            return { sent: true, configured: true, provider: "smtp" };
        }
        catch (error) {
            console.error("[EmailService] SMTP dispatch error:", error === null || error === void 0 ? void 0 : error.message);
            return {
                sent: false,
                configured: true,
                provider: "smtp",
                reason: (error === null || error === void 0 ? void 0 : error.message) || "SMTP error",
            };
        }
    }
    console.warn(`[EmailService] No email provider configured (RESEND_API_KEY or SMTP_* missing). Skipped email "${params.subject}" to ${params.to}.`);
    return {
        sent: false,
        configured: false,
        reason: "Email provider credentials not configured",
    };
});
const sendVerificationEmail = (params) => __awaiter(void 0, void 0, void 0, function* () {
    const templatePath = path_1.default.join(__dirname, "../views/verifyEmail.ejs");
    const verificationLink = `${getFrontendBaseUrl()}/verify-email?token=${encodeURIComponent(params.rawToken)}&email=${encodeURIComponent(params.email)}`;
    const html = yield ejs_1.default.renderFile(templatePath, {
        fullName: params.fullName,
        otpCode: params.otpCode,
        verificationLink,
        expiresInMinutes: params.expiresInMinutes,
    });
    return sendHtmlEmail({
        to: params.email,
        subject: "Verify your Pixora email address",
        html,
    });
});
exports.sendVerificationEmail = sendVerificationEmail;
const sendPasswordResetEmail = (params) => __awaiter(void 0, void 0, void 0, function* () {
    const templatePath = path_1.default.join(__dirname, "../views/resetPassword.ejs");
    const resetLink = `${getFrontendBaseUrl()}/reset-password/${encodeURIComponent(params.rawToken)}`;
    const html = yield ejs_1.default.renderFile(templatePath, {
        fullName: params.fullName,
        resetLink,
        expiresInMinutes: params.expiresInMinutes,
    });
    return sendHtmlEmail({
        to: params.email,
        subject: "Reset your Pixora password",
        html,
    });
});
exports.sendPasswordResetEmail = sendPasswordResetEmail;
const sendBookingNotificationEmail = (params) => __awaiter(void 0, void 0, void 0, function* () {
    const templatePath = path_1.default.join(__dirname, "../views/bookingNotification.ejs");
    const actionUrl = `${getFrontendBaseUrl()}/dashboard`;
    const html = yield ejs_1.default.renderFile(templatePath, {
        title: params.title,
        message: params.message,
        reference: params.reference || "",
        actionUrl,
    });
    return sendHtmlEmail({
        to: params.email,
        subject: `Pixora: ${params.title}`,
        html,
    });
});
exports.sendBookingNotificationEmail = sendBookingNotificationEmail;
