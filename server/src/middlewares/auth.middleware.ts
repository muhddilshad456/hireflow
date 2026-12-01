import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AuthUser } from "../types/AuthUser";
import { container } from "../dependency-injection/container";
import { TYPES } from "../dependency-injection/types";
import { IUserRepository } from "../repositories/user/interfaces/IUserRepository";

export interface AuthRequest extends Request {
  user?: AuthUser;
}

const userRepository = container.get<IUserRepository>(TYPES.UserRepository);

export const verifyAccessToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({
        message: "access token missing..",
      });
    }
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(
      token,
      process.env.JWT_ACCESS_SECRET as string,
    ) as AuthUser;

    const user = await userRepository.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        message: "User not found",
      });
    }

    // Check whether the user is blocked
    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: "Your account has been blocked",
        error: "ACCOUNT_BLOCKED",
      });
    }

    req.user = decoded;
    next();
  } catch (error: unknown) {
    return res.status(401).json({
      message:
        error instanceof Error ? error.message : "Invalid or expired token",
    });
  }
};
