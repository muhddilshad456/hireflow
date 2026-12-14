import { injectable } from "inversify";
import { BaseRepository } from "../../base/implementation/base.repository";
import {
  ITransaction,
  TransactionModel,
  TransactionStatus,
} from "../../../models/subscription/transaction.model";
import { ITransactionRepository } from "../interface/ITransactionRepository";
import { QueryFilter } from "mongoose";

@injectable()
export class TransactionRepository
  extends BaseRepository<ITransaction>
  implements ITransactionRepository
{
  constructor() {
    super(TransactionModel);
  }
  async findTransactions(
    filter: QueryFilter<ITransaction>,
    page: number,
    limit: number,
  ): Promise<ITransaction[]> {
    return TransactionModel.find(filter)
      .populate("companyId", "companyName")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
  }

  async countTransactions(filter: QueryFilter<ITransaction>): Promise<number> {
    return TransactionModel.countDocuments(filter);
  }

  async saveSuccess(
    paymentIntentId: string,
    data: Partial<ITransaction>,
  ): Promise<void> {
    // update the record if it exists, otherwise create it
    await TransactionModel.updateOne(
      { stripePaymentIntentId: paymentIntentId },
      { $set: data, $unset: { failureReason: 1 } },
      { upsert: true },
    );
  }

  async saveFailed(
    paymentIntentId: string,
    data: Partial<ITransaction>,
  ): Promise<void> {
    try {
      // never match a successful record
      await TransactionModel.updateOne(
        {
          stripePaymentIntentId: paymentIntentId,
          status: { $ne: TransactionStatus.SUCCESS },
        },
        { $set: data },
        { upsert: true },
      );
    } catch (error) {
      // 11000 = duplicate key: a record for this payment already exists
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
}
