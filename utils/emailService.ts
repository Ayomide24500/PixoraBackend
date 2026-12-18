import path from "path";
import ejs from "ejs";
import { Resend } from "resend";

export interface EmailDispatchResult {
  sent: boolean;
  configured: boolean;
  provider?: "resend" | "smtp";
  reason?: string;
}

const getFrontendBaseUrl = (): string => {
  const isProd = process.env.NODE_ENV === "production";
  if (isProd) {
    return (
      process.env.FRONTEND_URL ||
      process.env.APP_URL_DEPLOY ||
      "http://localhost:5173"
    ).replace(/\/+$/, "");
  }
  return (
    process.env.FRONTEND_URL ||
    process.env.APP_URL ||
    "http://localhost:5173"
  ).replace(/\/+$/, "");
};

const getFromAddress = (): string => {
  return process.env.EMAIL_FROM || "Pixora <noreply@pixora.ng>";
};

const sendHtmlEmail = async (params: {
  to: string;
  subject: string;
  html: string;
}): Promise<EmailDispatchResult> => {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();

  if (resendKey) {
    try {
      const resend = new Resend(resendKey);
      const { error } = await resend.emails.send({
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
    } catch (error: any) {
      console.error("[EmailService] Resend exception:", error?.message);
      return {
        sent: false,
        configured: true,
        provider: "resend",
        reason: error?.message || "Resend error",
      };
    }
  }

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const nodemailer = await import("nodemailer");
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

      await transporter.sendMail({
        from: getFromAddress(),
        to: params.to,
        subject: params.subject,
        html: params.html,
      });

      return { sent: true, configured: true, provider: "smtp" };
    } catch (error: any) {
      console.error("[EmailService] SMTP dispatch error:", error?.message);
      return {
        sent: false,
        configured: true,
        provider: "smtp",
        reason: error?.message || "SMTP error",
      };
    }
  }

  console.warn(
    `[EmailService] No email provider configured (RESEND_API_KEY or SMTP_* missing). Skipped email "${params.subject}" to ${params.to}.`,
  );
  return {
    sent: false,
    configured: false,
    reason: "Email provider credentials not configured",
  };
};

export const sendVerificationEmail = async (params: {
  email: string;
  fullName: string;
  otpCode: string;
  rawToken: string;
  expiresInMinutes: number;
}): Promise<EmailDispatchResult> => {
  const templatePath = path.join(__dirname, "../views/verifyEmail.ejs");
  const verificationLink = `${getFrontendBaseUrl()}/verify-email?token=${encodeURIComponent(
    params.rawToken,
  )}&email=${encodeURIComponent(params.email)}`;

  const html = await ejs.renderFile(templatePath, {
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
};

export const sendPasswordResetEmail = async (params: {
  email: string;
  fullName: string;
  rawToken: string;
  expiresInMinutes: number;
}): Promise<EmailDispatchResult> => {
  const templatePath = path.join(__dirname, "../views/resetPassword.ejs");
  const resetLink = `${getFrontendBaseUrl()}/reset-password/${encodeURIComponent(
    params.rawToken,
  )}`;

  const html = await ejs.renderFile(templatePath, {
    fullName: params.fullName,
    resetLink,
    expiresInMinutes: params.expiresInMinutes,
  });

  return sendHtmlEmail({
    to: params.email,
    subject: "Reset your Pixora password",
    html,
  });
};

export const sendBookingNotificationEmail = async (params: {
  email: string;
  title: string;
  message: string;
  reference?: string;
}): Promise<EmailDispatchResult> => {
  const templatePath = path.join(
    __dirname,
    "../views/bookingNotification.ejs",
  );
  const actionUrl = `${getFrontendBaseUrl()}/dashboard`;

  const html = await ejs.renderFile(templatePath, {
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
};
