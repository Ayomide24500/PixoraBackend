"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendBookingNotificationEmail = exports.sendPasswordResetEmail = exports.sendVerificationEmail = void 0;
// Consolidated into utils/emailService.ts for Pixora.
var emailService_1 = require("./emailService");
Object.defineProperty(exports, "sendVerificationEmail", { enumerable: true, get: function () { return emailService_1.sendVerificationEmail; } });
Object.defineProperty(exports, "sendPasswordResetEmail", { enumerable: true, get: function () { return emailService_1.sendPasswordResetEmail; } });
Object.defineProperty(exports, "sendBookingNotificationEmail", { enumerable: true, get: function () { return emailService_1.sendBookingNotificationEmail; } });
