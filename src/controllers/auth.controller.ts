
import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { timingSafeEqual } from "crypto";

import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";
import { signupSchema } from "../validations/auth.validation.js";
import type { AuthRequest } from "../middleware/auth.middleware.js";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

// GET LOGGED-IN USER
export const getMe = async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findById(req.userId).select(
      "name email role avatar createdAt"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("GetMe Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch user details",
    });
  }
};

// SIGNUP
export const signup = async (req: Request, res: Response) => {
  try {
    const validation = signupSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues,
      });
    }

    const { name, email, password, adminSecretCode } = validation.data;

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    // Normal signup always gets user role
    let role: "user" | "admin" = "user";

    // Admin signup requires secret code
    if (adminSecretCode) {
      const secretCode = process.env.ADMIN_SECRET_CODE;

      if (!secretCode) {
        return res.status(500).json({
          success: false,
          message: "Admin registration is not configured",
        });
      }

      const providedBuffer = Buffer.from(adminSecretCode);
      const secretBuffer = Buffer.from(secretCode);

      const isValidCode =
        providedBuffer.length === secretBuffer.length &&
        timingSafeEqual(providedBuffer, secretBuffer);

      if (!isValidCode) {
        return res.status(403).json({
          success: false,
          message: "Invalid admin secret code",
        });
      }

      // Only one active admin allowed through public signup
      const existingAdmin = await User.findOne({
        role: "admin",
        isDeleted: false,
      });

      if (existingAdmin) {
        return res.status(403).json({
          success: false,
          message: "Admin account already exists",
        });
      }

      role = "admin";
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role,
    });

    // Automatically login after signup
    const token = generateToken(user._id.toString());

    res.cookie("token", token, cookieOptions);

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Signup Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// LOGIN
export const login = async (req: Request, res: Response) => {
  try {
    const validation = signupSchema
      .pick({
        email: true,
        password: true,
      })
      .safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid email or password format",
        errors: validation.error.issues,
      });
    }

    const { email, password } = validation.data;

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const token = generateToken(user._id.toString());

    res.cookie("token", token, cookieOptions);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// LOGOUT
export const logout = (_req: Request, res: Response) => {
  res.clearCookie("token", cookieOptions);

  return res.status(200).json({
    success: true,
    message: "Logout successful",
  });
};
