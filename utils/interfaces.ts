import { Request } from "express";
import { Http, UserRole } from "./enums";

export interface iError {
  name: string;
  message: string;
  status: Http;
  success: boolean;
}

export interface IJwtPayload {
  userId: string;
  role: UserRole;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    role: UserRole;
    email: string;
    fullName: string;
    isEmailVerified: boolean;
    isActive: boolean;
  };
}

export interface IPaymentBreakdown {
  currency: string;
  serviceAmountMinor: number;
  customerFeeMinor: number;
  customerTotalMinor: number;
  providerCommissionMinor: number;
  providerNetMinor: number;
  serviceAmount: number;
  customerFee: number;
  customerTotal: number;
  providerCommission: number;
  providerNet: number;
}
