import { Request, Response, NextFunction } from "express";
import { inject, injectable } from "inversify";
import { TYPES } from "../../../../dependency-injection/types";
import { IUserService } from "../../../../services/v1/user/interface/IUserService";
import { ResponseHandler } from "../../../../utils/responseHandler";
import { IUserController } from "../interface/IUserController";
import { AuthRequest } from "../../../../middlewares/auth.middleware";
import { USER_MESSAGES } from "../../../../constants/messages/user";

@injectable()
export class UserController implements IUserController {
  constructor(@inject(TYPES.UserService) private _userService: IUserService) {}
  //* get all users
  async getAllUsers(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const search = (req.query.search as string) || "";
      const status = (req.query.status as string) || "";

      const result = await this._userService.getAllUser(
        page,
        limit,
        search,
        status,
      );

      ResponseHandler.success(res, "Fetched users successfully", result);
    } catch (error) {
      next(error);
    }
  }
  //* update user
  async updateUser(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const id = req.params.userId as string;
      const status = req.body.status as string;
      console.log();
      await this._userService.updateStatus(id, status);
      ResponseHandler.success(res, "Status updated successfully");
    } catch (error) {
      next(error);
    }
  }
  //* register fcm token
  async registerFcmToken(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { token } = req.body;

      await this._userService.registerFcmToken(userId, token);

      ResponseHandler.success(res, USER_MESSAGES.FCM_TOKEN_REGISTERED);
    } catch (error) {
      next(error);
    }
  }
}
