import { inject, injectable } from "inversify";
import { IUserService } from "../interface/IUserService";
import { TYPES } from "../../../../dependency-injection/types";
import { IUserRepository } from "../../../../repositories/user/interfaces/IUserRepository";
import { NotFoundError } from "../../../../errors/not-found.error";
import { ConflictError } from "../../../../errors/conflict.error";
import { GetAllUsersResponse } from "../../../../types/getAllUsers";
import { USER_MESSAGES } from "../../../../constants/messages/user";
import { BadRequestError } from "../../../../errors/bad-request.error";

@injectable()
export class UserService implements IUserService {
  constructor(
    @inject(TYPES.UserRepository) private _userRepository: IUserRepository,
  ) {}
  //* get all users
  async getAllUser(
    page: number,
    limit: number,
    search: string,
    status: string,
  ): Promise<GetAllUsersResponse> {
    const { users, totalUsers } = await this._userRepository.getAllUsers(
      page,
      limit,
      search,
      status,
    );

    const totalPages = Math.ceil(totalUsers / limit);

    const formattedUsers = users.map((user) => ({
      id: user._id?.toString(),
      name: user.name,
      email: user.email,
      status: user.isBlocked ? "Blocked" : "Active",
    }));

    console.log("formatted usres : ", formattedUsers);

    return {
      users: formattedUsers,
      totalUsers,
      totalPages,
      currentPage: page,
    };
  }
  //* update status
  async updateStatus(id: string, status: string): Promise<void> {
    const user = await this._userRepository.findById(id);

    if (!user) throw new NotFoundError(USER_MESSAGES.USER_NOT_FOUND);

    const currentStatus = user.isBlocked ? "BLOCKED" : "ACTIVE";

    if (status == currentStatus) {
      throw new ConflictError(`User already ${currentStatus}`);
    }

    const isBlocked = status == "BLOCKED";

    await this._userRepository.update(id, { isBlocked });
  }
  //* register fcm token
  async registerFcmToken(
    userId: string | undefined,
    token: unknown,
  ): Promise<void> {
    if (!userId) {
      throw new BadRequestError(USER_MESSAGES.USER_ID_REQUIRED);
    }

    if (typeof token !== "string" || !token.trim()) {
      throw new BadRequestError(USER_MESSAGES.INVALID_FCM_TOKEN);
    }

    const user = await this._userRepository.findById(userId);

    if (!user) {
      throw new NotFoundError(USER_MESSAGES.USER_NOT_FOUND);
    }

    await this._userRepository.addFcmToken(userId, token.trim());
  }
}
