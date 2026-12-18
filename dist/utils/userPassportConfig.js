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
const passport_1 = __importDefault(require("passport"));
const passport_google_oauth20_1 = require("passport-google-oauth20");
passport_1.default.serializeUser((user, done) => {
    done(null, user);
});
passport_1.default.deserializeUser((user, done) => {
    done(null, user);
});
const isProd = process.env.NODE_ENV === "production";
const clientID = process.env.GOOGLE_ID;
const clientSecret = process.env.GOOGLE_SECRET;
if (clientID && clientSecret) {
    // School Google login ('google')
    passport_1.default.use(new passport_google_oauth20_1.Strategy({
        clientID,
        clientSecret,
        callbackURL: isProd
            ? process.env.GOOGLE_AUTH_CALLBACK_PROD
            : process.env.GOOGLE_AUTH_CALLBACK_LOCAL,
    }, (accessToken, refreshToken, profile, done) => __awaiter(void 0, void 0, void 0, function* () { return done(null, profile); })));
    // Teacher Google login ('google-teacher')
    passport_1.default.use("google-teacher", new passport_google_oauth20_1.Strategy({
        clientID,
        clientSecret,
        callbackURL: isProd
            ? process.env.GOOGLE_TEACHER_AUTH_CALLBACK_PROD
            : process.env.GOOGLE_TEACHER_AUTH_CALLBACK_LOCAL,
    }, (accessToken, refreshToken, profile, done) => __awaiter(void 0, void 0, void 0, function* () { return done(null, profile); })));
}
else {
    console.warn("Google login is off: GOOGLE_ID / GOOGLE_SECRET not set");
}
