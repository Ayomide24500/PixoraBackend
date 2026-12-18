"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const contactController_1 = require("../controller/contactController");
const rateLimiters_1 = require("../../middlewares/rateLimiters");
const router = (0, express_1.Router)();
router.route("/").post(rateLimiters_1.strictLimiter, contactController_1.submitContactInquiry);
exports.default = router;
