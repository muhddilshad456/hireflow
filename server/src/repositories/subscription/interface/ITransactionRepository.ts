import { QueryFilter } from "mongoose";
import { ITransaction } from "../../../models/subscription/transaction.model";
import { IBaseRepository } from "../../base/interface/IBaseRepository";

export interface ITransactionRepository extends IBaseRepository<ITransaction> {
  findTransactions(
    filter: QueryFilter<ITransaction>,
    page: number,
    limit: number,
  ): Promise<ITransaction[]>;

  countTransactions(filter: QueryFilter<ITransaction>): Promise<number>;
  saveSuccess(
    paymentIntentId: string,
    data: Partial<ITransaction>,
  ): Promise<void>;
  saveFailed(
    paymentIntentId: string,
    data: Partial<ITransaction>,
  ): Promise<void>;
}
