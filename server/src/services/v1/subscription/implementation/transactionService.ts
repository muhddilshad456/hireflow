import { inject, injectable } from "inversify";
import { ITransactionRepository } from "../../../../repositories/subscription/interface/ITransactionRepository";
import {
  CreateTransactionDTO,
  ITransactionService,
  TransactionFilters,
  TransactionListResponse,
} from "../interface/ITransactionService";
import { TYPES } from "../../../../dependency-injection/types";
import {
  ITransaction,
  TransactionStatus,
} from "../../../../models/subscription/transaction.model";
import { QueryFilter, Types } from "mongoose";
import { IUserRepository } from "../../../../repositories/user/interfaces/IUserRepository";
import { COMPANY_MESSAGES } from "../../../../constants/messages/company";
import { TRANSACTION_MESSAGES } from "../../../../constants/messages/transaction";

@injectable()
export class TransactionService implements ITransactionService {
  constructor(
    @inject(TYPES.TransactionRepository)
    private _transactionRepository: ITransactionRepository,
    @inject(TYPES.UserRepository)
    private _userRepository: IUserRepository,
  ) {}

  async createTransaction(data: CreateTransactionDTO): Promise<ITransaction> {
    return this._transactionRepository.create({
      ...data,
      companyId: new Types.ObjectId(data.companyId),
      userId: new Types.ObjectId(data.userId),
    } as Partial<ITransaction>);
  }

  async updateTransaction(
    transactionId: string,
    data: Partial<ITransaction>,
  ): Promise<ITransaction | null> {
    return this._transactionRepository.update(transactionId, data);
  }

  async getCompanyTransactions(
    userId: string,
    filters: TransactionFilters,
  ): Promise<TransactionListResponse> {
    const user = await this._userRepository.findByIdWithCompany(userId);

    if (!user || !user.company) {
      throw new Error(COMPANY_MESSAGES.COMPANY_NOT_FOUND);
    }

    const filter = this.buildTransactionFilter(filters);

    filter.companyId = new Types.ObjectId(user.company._id.toString());

    return this.getTransactions(filter, filters);
  }

  async getAllTransactions(
    filters: TransactionFilters,
  ): Promise<TransactionListResponse> {
    const filter = this.buildTransactionFilter(filters);

    return this.getTransactions(filter, filters);
  }

  private buildTransactionFilter(
    filters: TransactionFilters,
  ): QueryFilter<ITransaction> {
    const filter: QueryFilter<ITransaction> = {};

    if (filters.status) {
      if (
        !Object.values(TransactionStatus).includes(
          filters.status as TransactionStatus,
        )
      ) {
        throw new Error(TRANSACTION_MESSAGES.INVALID_TRANSACTION_STATUS);
      }

      filter.status = filters.status as TransactionStatus;
    }

    if (filters.startDate || filters.endDate) {
      const createdAt: { $gte?: Date; $lt?: Date } = {};

      if (filters.startDate) {
        const startDate = new Date(filters.startDate);

        if (isNaN(startDate.getTime())) {
          throw new Error("Invalid start date");
        }

        createdAt.$gte = startDate;
      }

      if (filters.endDate) {
        const endDate = new Date(filters.endDate);

        if (isNaN(endDate.getTime())) {
          throw new Error("Invalid end date");
        }

        endDate.setDate(endDate.getDate() + 1);
        createdAt.$lt = endDate;
      }

      if (createdAt.$gte && createdAt.$lt && createdAt.$gte >= createdAt.$lt) {
        throw new Error("Invalid date range");
      }

      filter.createdAt = createdAt;
    }

    return filter;
  }

  private async getTransactions(
    filter: QueryFilter<ITransaction>,
    filters: TransactionFilters,
  ): Promise<TransactionListResponse> {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters.limit) || 10));

    const [transactions, total] = await Promise.all([
      this._transactionRepository.findTransactions(filter, page, limit),
      this._transactionRepository.countTransactions(filter),
    ]);

    return {
      transactions,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
