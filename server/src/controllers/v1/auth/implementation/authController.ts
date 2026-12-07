import { NextFunction, Request, Response } from "express";
import { ResendOtpDto } from "../../../../dtos/v1/auth/resend-otp.dto.js";
import { IAuthService } from "../../../../services/v1/auth/interface/IAuthService.js";
import { AuthRequest } from "../../../../middlewares/auth.middleware.js";
import { injectable, inject } from "inversify";
import { TYPES } from "../../../../dependency-injection/types.js";
import { ResponseHandler } from "../../../../utils/responseHandler";
import { IAuthController } from "../interface/IAuthController.js";
import { ForbiddenError } from "../../../../errors/forbidden.error.js";
import { AUTH_MESSAGES } from "../../../../constants/messages/auth.js";

@injectable()
export class AuthController implements IAuthController {
  constructor(@inject(TYPES.AuthService) private _authService: IAuthService) {}
  //* signup
  async signup(req: Request, res: Response, next: NextFunction) {
    try {
      const dto = req.body;
      const result = await this._authService.signup(dto);
      ResponseHandler.success(res, "Otp send successfully", {
        email: result.email,
      });
    } catch (error) {
      next(error);
    }
  }
  //* login
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const dto = req.body;
      const { user, accessToken, refreshToken } =
        await this._authService.login(dto);
      res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.status(200).json({
        user,
        accessToken,
      });
    } catch (error) {
      next(error);
    }
  }
  //* verify otp
  async verifyOtp(req: Request, res: Response, next: NextFunction) {
    try {
      const dto = req.body;
      await this._authService.verifyOtp(dto);
      ResponseHandler.success(res, "Otp verified successfully");
    } catch (error) {
      next(error);
    }
  }
  //* resend otp
  async resendOtp(req: Request, res: Response, next: NextFunction) {
    try {
      const dto: ResendOtpDto = req.body;
      await this._authService.resendOtp(dto.email);
      ResponseHandler.success(res, "Resend otp successfully");
    } catch (error) {
      next(error);
    }
  }
  //* refresh token
  async refreshToken(req: Request, res: Response, next: NextFunction) {
    try {
      const token = req.cookies.refreshToken;
      const result = await this._authService.refreshToken(token);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
  //* logout
  async logout(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.userId as string;
      await this._authService.logout(userId);
      res.clearCookie("refreshToken");
      res.json({ message: "Logged out successfully.." });
    } catch (error) {
      next(error);
    }
  }
  //* get current user
  async getCurrentUser(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.userId as string;
      console.log(userId);
      const result = await this._authService.getCurrentUser(userId);
      ResponseHandler.success(res, "Token Check successfull..", result);
    } catch (error) {
      next(error);
    }
  }
  //* google auth url
  async getGoogleAuthUrl(req: Request, res: Response, next: NextFunction) {
    try {
      const url = await this._authService.getGoogleAuthUrl();
      return res.redirect(url);
    } catch (error) {
      next(error);
    }
  }
  //* handle google callback
  async handleGoogleCallback(req: Request, res: Response, next: NextFunction) {
    try {
      const code = req.query.code as string;

      if (!code) {
        res.status(400).json({ message: "No code provided" });
        return;
      }

      const result = await this._authService.handleGoogleCallback(code);

      res.cookie("refreshToken", result.refreshToken, {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.redirect(
        `${process.env.FRONTEND_URL}/google-success?token=${result.accessToken}`,
      );
    } catch (error) {
      if (error instanceof ForbiddenError) {
        if (error.message === AUTH_MESSAGES.GOOGLE_ACCOUNT_ALREADY_EXISTS) {
          return res.redirect(
            `${process.env.FRONTEND_URL}/login?error=auth_method_mismatch`,
          );
        }

        if (error.message === AUTH_MESSAGES.GOOGLE_LOGIN_BLOCKED) {
          return res.redirect(
            `${process.env.FRONTEND_URL}/login?error=account_blocked`,
          );
        }
      }
      next(error);
    }
  }
  //* accept invite
  async acceptInvite(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id, token, password } = req.body;
      const result = await this._authService.acceptInvite(id, token, password);
      ResponseHandler.success(res, "account created successfull.", result);
    } catch (error) {
      next(error);
    }
  }
}
