import { ITransaction } from "../../../../models/subscription/transaction.model";

export interface TransactionFilters {
  page?: number;
  limit?: number;
  status?: string;
  startDate?: string;
  endDate?: string;
}

export interface TransactionListResponse {
  transactions: ITransaction[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateTransactionDTO {
  companyId: string;
  userId: string;
  amount: number;
  currency?: string;
  status: string;
  type: string;
  stripeCheckoutSessionId?: string;
  stripeInvoiceId?: string;
  stripePaymentIntentId?: string;
  stripeSubscriptionId?: string;
  failureReason?: string;
  paidAt?: Date;
}

export interface ITransactionService {
  createTransaction(data: CreateTransactionDTO): Promise<ITransaction>;

  updateTransaction(
    transactionId: string,
    data: Partial<ITransaction>,
  ): Promise<ITransaction | null>;

  getCompanyTransactions(
    userId: string,
    filters: TransactionFilters,
  ): Promise<TransactionListResponse>;

  getAllTransactions(
    filters: TransactionFilters,
  ): Promise<TransactionListResponse>;
}
