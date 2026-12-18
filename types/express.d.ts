import { UserRole } from "../utils/enums";

declare global {
  namespace Express {
    interface User {
      userId: string;
      role: UserRole;
      email: string;
      fullName: string;
      isEmailVerified: boolean;
      isActive: boolean;
    }
  }
}

export {};
