import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";

passport.serializeUser((user: any, done) => {
  done(null, user);
});

passport.deserializeUser((user: any, done) => {
  done(null, user);
});

const isProd = process.env.NODE_ENV === "production";
const clientID = process.env.GOOGLE_ID;
const clientSecret = process.env.GOOGLE_SECRET;

if (clientID && clientSecret) {
  // School Google login ('google')
  passport.use(
    new GoogleStrategy(
      {
        clientID,
        clientSecret,
        callbackURL: isProd
          ? process.env.GOOGLE_AUTH_CALLBACK_PROD!
          : process.env.GOOGLE_AUTH_CALLBACK_LOCAL!,
      },
      async (accessToken, refreshToken, profile, done) => done(null, profile as any),
    ),
  );

  // Teacher Google login ('google-teacher')
  passport.use(
    "google-teacher",
    new GoogleStrategy(
      {
        clientID,
        clientSecret,
        callbackURL: isProd
          ? process.env.GOOGLE_TEACHER_AUTH_CALLBACK_PROD!
          : process.env.GOOGLE_TEACHER_AUTH_CALLBACK_LOCAL!,
      },
      async (accessToken, refreshToken, profile, done) => done(null, profile as any),
    ),
  );
} else {
  console.warn("Google login is off: GOOGLE_ID / GOOGLE_SECRET not set");
}