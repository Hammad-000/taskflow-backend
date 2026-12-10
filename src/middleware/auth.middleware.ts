
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import User from "../models/User.js";

interface JwtPayload {
  userId: string;
}

export interface AuthRequest extends Request {
  userId?: string;
}

const authMiddleware = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const token = req.cookies?.token;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please login.",
      });
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      console.error("JWT_SECRET is missing!");

      return res.status(500).json({
        success: false,
        message: "Server authentication configuration error.",
      });
    }

    let decoded: JwtPayload;

    try {
      decoded = jwt.verify(token, secret) as JwtPayload;
    } catch {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired token. Please login again.",
      });
    }

    if (!decoded.userId) {
      return res.status(401).json({
        success: false,
        message: "Invalid token payload.",
      });
    }

    const user = await User.findById(decoded.userId).select(
      "_id isDeleted"
    );

    if (!user || user.isDeleted) {
      return res.status(401).json({
        success: false,
        message: "Account not found or has been deleted.",
      });
    }

    req.userId = user._id.toString();

    return next();
  } catch (error) {
    console.error("Authentication Middleware Error:", error);

    return res.status(500).json({
      success: false,
      message: "Authentication failed due to a server error.",
    });
  }
};

export default authMiddleware;
