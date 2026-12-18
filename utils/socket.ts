import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import jwt from "jsonwebtoken";
import conversationModel from "../app/model/conversationModel";
import userModel from "../app/model/userModel";
import { UserRole } from "./enums";
import { IJwtPayload } from "./interfaces";
import { TOKEN_COOKIE_NAME } from "../middlewares/authMiddleware";

let ioInstance: Server | null = null;

const parseCookieToken = (cookieHeader?: string): string | null => {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const [k, ...rest] = part.trim().split("=");
    if (k === TOKEN_COOKIE_NAME) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
};

export const initSocketServer = (
  httpServer: HttpServer,
  allowedOrigins: string[],
): Server => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });

  ioInstance.use(async (socket: Socket, next) => {
    try {
      const authToken =
        (socket.handshake.auth?.token as string | undefined) ||
        parseCookieToken(socket.handshake.headers.cookie);

      if (!authToken || !process.env.JWT_SECRET) {
        return next(new Error("Unauthorized socket connection"));
      }

      const decoded = jwt.verify(
        authToken,
        process.env.JWT_SECRET,
      ) as IJwtPayload;

      const user = await userModel
        .findById(decoded.userId)
        .select("_id role isActive isSuspended")
        .lean();

      if (!user || !user.isActive || user.isSuspended) {
        return next(new Error("Unauthorized user"));
      }

      socket.data.userId = String(user._id);
      socket.data.role = user.role;
      next();
    } catch {
      next(new Error("Invalid authentication token"));
    }
  });

  ioInstance.on("connection", (socket: Socket) => {
    const userId = socket.data.userId as string;
    const role = socket.data.role as UserRole;

    socket.join(`user:${userId}`);
    if (role === UserRole.ADMIN) {
      socket.join("role:admin");
    }

    socket.on("conversation:join", async (conversationId: string) => {
      try {
        if (!conversationId) return;
        const convo = await conversationModel.findById(conversationId).lean();
        if (!convo) return;

        const isParticipant =
          String(convo.customerId) === userId ||
          String(convo.providerUserId) === userId ||
          role === UserRole.ADMIN;

        if (isParticipant) {
          socket.join(`conversation:${conversationId}`);
        }
      } catch {
        // Ignore invalid join requests safely
      }
    });

    socket.on("conversation:leave", (conversationId: string) => {
      if (conversationId) {
        socket.leave(`conversation:${conversationId}`);
      }
    });
  });

  return ioInstance;
};

export const getSocketServer = (): Server | null => ioInstance;

export const emitToUser = (userId: string, event: string, payload: any) => {
  if (!ioInstance) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
};

export const emitToConversation = (
  conversationId: string,
  event: string,
  payload: any,
) => {
  if (!ioInstance) return;
  ioInstance.to(`conversation:${conversationId}`).emit(event, payload);
};

export const emitToAdmins = (event: string, payload: any) => {
  if (!ioInstance) return;
  ioInstance.to("role:admin").emit(event, payload);
};
