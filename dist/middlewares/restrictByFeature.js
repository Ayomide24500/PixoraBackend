"use strict";
// import { NextFunction, Request, Response } from "express";
// import { checkFeatureAccess } from "../utils/checkFeatureAccess";
// import { Package } from "../utils/enums";
// import { PackageFeatureAccess } from "../utils/restrictions";
Object.defineProperty(exports, "__esModule", { value: true });
// export const restrictByFeature =
//   (feature: keyof (typeof PackageFeatureAccess)[Package]) =>
//   async (req: Request, res: Response, next: NextFunction): Promise<void> => {
//     const schoolID = req.params.schoolID || req.body.schoolID;
//     const result = await checkFeatureAccess(schoolID, feature);
//     if (!result.allowed) {
//       res.status(403).json({ message: result.message });
//     }
//     next();
//   };
