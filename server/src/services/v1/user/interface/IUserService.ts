import { GetAllUsersResponse } from "../../../../types/getAllUsers";

export interface IUserService {
  getAllUser(
    page: number,
    limit: number,
    search: string,
    status: string,
  ): Promise<GetAllUsersResponse>;
  updateStatus(id: string, status: string): Promise<void>;
  registerFcmToken(userId: string | undefined, token: unknown): Promise<void>;
}
