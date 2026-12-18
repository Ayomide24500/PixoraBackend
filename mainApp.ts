import { Application, NextFunction, Request, Response } from "express";
import { mainError } from "./error/mainError";
import { Http } from "./utils/enums";
import { errorHandler } from "./error/errorHandler";

import authRouter from "./app/router/authRouter";
import categoryRouter from "./app/router/categoryRouter";
import providerRouter from "./app/router/providerRouter";
import bookingRouter from "./app/router/bookingRouter";
import paymentRouter from "./app/router/paymentRouter";
import messagingRouter from "./app/router/messagingRouter";
import notificationRouter from "./app/router/notificationRouter";
import reviewRouter from "./app/router/reviewRouter";
import disputeRouter from "./app/router/disputeRouter";
import favoriteRouter from "./app/router/favoriteRouter";
import contactRouter from "./app/router/contactRouter";
import adminRouter from "./app/router/adminRouter";

export const mainApp = (app: Application) => {
  app.get("/pixora/api", (req: Request, res: Response) => {
    res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Welcome to Pixora Marketplace API",
    });
  });

  app.get("/pixora/api/health", (req: Request, res: Response) => {
    res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Pixora API healthy",
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/", (req: Request, res: Response) => {
    res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Pixora Backend Service Running",
    });
  });

  // Domain API Routes
  app.use("/pixora/api/auth", authRouter);
  app.use("/pixora/api/categories", categoryRouter);
  app.use("/pixora/api/providers", providerRouter);
  app.use("/pixora/api/bookings", bookingRouter);
  app.use("/pixora/api/payments", paymentRouter);
  app.use("/pixora/api/messaging", messagingRouter);
  app.use("/pixora/api/notifications", notificationRouter);
  app.use("/pixora/api/reviews", reviewRouter);
  app.use("/pixora/api/disputes", disputeRouter);
  app.use("/pixora/api/favorites", favoriteRouter);
  app.use("/pixora/api/contact", contactRouter);
  app.use("/pixora/api/admin", adminRouter);

  app.all("*splat", (req: Request, res: Response, next: NextFunction) => {
    next(
      new mainError({
        name: "Route Error",
        message: `Route Error: ${req.originalUrl} does not exist`,
        status: Http.Bad,
        success: false,
      }),
    );
  });

  app.use(errorHandler);
};
