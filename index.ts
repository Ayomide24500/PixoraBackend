import express, { Application, NextFunction, Request, Response } from "express";
import http from "http";
import "dotenv/config";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import session from "express-session";
import { sanitize } from "express-mongo-sanitize";
import MongoDB from "connect-mongodb-session";
import compression from "compression";
import hpp from "hpp";
import passport from "passport";
import { mainApp } from "./mainApp";
import { databaseConfig } from "./utils/databaseConfig";
import { initSocketServer } from "./utils/socket";
import { seedDefaultCategories } from "./utils/seedCategories";
import "./utils/userPassportConfig";

dotenv.config();

const isProd = process.env.NODE_ENV === "production";

if (isProd && (!process.env.SESSION_SECRET || !process.env.JWT_SECRET)) {
  throw new Error("SESSION_SECRET and JWT_SECRET must be configured in production");
}

const mongoURL = isProd
  ? process.env.MONGO_DB_URL_ONLINE || process.env.MONGODB_URI || ""
  : process.env.MONGO_DB_URL ||
    process.env.MONGODB_URI ||
    "mongodb://127.0.0.1:27017/pixora";

const MongoDBStore = MongoDB(session);
const store = new MongoDBStore({  
  uri: mongoURL,
  collection: "sessions",
});
store.on("error", (err) => {
  console.error("Session store error:", err);
});

const allowedOrigins = (
  isProd
    ? [
        process.env.FRONTEND_URL,
        process.env.APP_URL_DEPLOY,
        process.env.APP_URL_DEPLOY2,
      ]
    : [
        process.env.FRONTEND_URL || "http://localhost:5173",
        process.env.APP_URL || "http://localhost:5173",
        "http://127.0.0.1:5173",
      ]
).filter(Boolean) as string[];

export const app: Application = express();
const server = http.createServer(app);
const port = Number(process.env.PORT) || 8080;

app.set("etag", "weak");
app.set("trust proxy", 1);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "x-device-name",
      "x-paystack-signature",
    ],
    methods: ["GET", "PUT", "PATCH", "POST", "DELETE", "OPTIONS"],
  }),
);

app.use(
  compression({
    level: 6,
    filter: (req: Request, res: Response): boolean => {
      if (req.headers["x-no-compression"]) return false;
      if (
        req.headers.accept === "text/event-stream" ||
        res.getHeader("Content-Type") === "text/event-stream"
      ) {
        return false;
      }
      return compression.filter(req, res);
    },
  }),
);

app.use(
  session({
    secret: process.env.SESSION_SECRET || "pixora-local-session-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 24,
      httpOnly: true,
      sameSite: isProd ? "none" : "lax",
      secure: isProd,
    },
    store,
  }),
);

app.use(passport.initialize());
app.use(passport.session());
app.use(hpp());

app.use(
  cookieParser(process.env.SESSION_SECRET || "pixora-local-session-secret"),
);
app.use(helmet());
app.use(morgan(isProd ? "combined" : "dev"));

app.use(
  express.json({
    limit: "5mb",
    verify: (req: any, _res, buf) => {
      req.rawBody = buf.toString("utf8");
    },
  }),
);
app.use(express.urlencoded({ extended: true, limit: "5mb" }));

app.use((req: Request, _res: Response, next: NextFunction) => {
  if (req.body) {
    req.body = sanitize(req.body);
  }
  if (req.params) {
    req.params = sanitize(req.params) as typeof req.params;
  }
  next();
});

mainApp(app);
initSocketServer(server, allowedOrigins);

export const startServer = async () => {
  await databaseConfig();
  await seedDefaultCategories();

  return new Promise<http.Server>((resolve) => {
    server.listen(port, "0.0.0.0", () => {
      console.clear()
      console.log(`Pixora Backend Connected On Port ${port}`);
      resolve(server);
    });
  });
};

if (require.main === module) {
  startServer().catch((err) => {
    console.error("Failed to start Pixora backend:", err);
    process.exit(1);
  });
}

process.on("uncaughtException", (error: Error) => {
  console.error("Critical Uncaught Exception Intercepted:", error);
  process.exit(1);
});

process.on("unhandledRejection", (reason: any) => {
  console.error("Critical Unhandled Rejection Intercepted:", reason);
  server.close(() => {
    process.exit(1);
  });
});
