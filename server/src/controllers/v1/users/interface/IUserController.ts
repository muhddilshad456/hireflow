import { Request, Response, NextFunction } from "express";
import { AuthRequest } from "../../../../middlewares/auth.middleware";

export interface IUserController {
  getAllUsers(req: Request, res: Response, next: NextFunction): Promise<void>;
  updateUser(req: Request, res: Response, next: NextFunction): Promise<void>;
  registerFcmToken(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void>;
}
