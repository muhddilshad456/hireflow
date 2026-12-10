import { Router } from "express";
import { verifyAccessToken } from "../../../middlewares/auth.middleware";
import { container } from "../../../dependency-injection/container";
import { IUserController } from "../../../controllers/v1/users/interface/IUserController";
import { TYPES } from "../../../dependency-injection/types";

const router = Router();

const userController = container.get<IUserController>(TYPES.UserController);

router.post(
  "/fcm-token",
  verifyAccessToken,
  userController.registerFcmToken.bind(userController),
);

export default router;
