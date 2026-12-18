import { Request, Response, NextFunction } from "express";
import contactInquiryModel from "../model/contactInquiryModel";
import { mainError } from "../../error/mainError";
import { Http } from "../../utils/enums";

export const submitContactInquiry = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { name, email, topic, message } = req.body;
    if (!name || !email || !message) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Name, email, and message are required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const inquiry = await contactInquiryModel.create({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      topic: topic ? String(topic).trim() : "General Inquiry",
      message: String(message).trim(),
    });
    return void res.status(Http.Created).json({
      success: true,
      status: Http.Created,
      message: "Your inquiry has been received by the Pixora support team.",
      data: inquiry,
    });
  } catch (error: unknown) {
    next(error);
  }
};
