import mongoose, { Schema, Document, Types } from "mongoose";

export enum TransactionStatus {
  SUCCESS = "SUCCESS",
  FAILED = "FAILED",
  CANCELLED = "CANCELLED",
}

export enum TransactionType {
  INITIAL = "INITIAL",
  RENEWAL = "RENEWAL",
}

export interface ITransaction extends Document {
  _id: Types.ObjectId;

  companyId: Types.ObjectId;
  userId: Types.ObjectId;

  amount: number;
  currency: string;

  status: TransactionStatus;
  type: TransactionType;

  stripeCheckoutSessionId?: string;
  stripeInvoiceId?: string;
  stripePaymentIntentId?: string;
  stripeSubscriptionId?: string;

  failureReason?: string;

  paidAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<ITransaction>(
  {
    companyId: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      required: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    amount: {
      type: Number,
      required: true,
    },

    currency: {
      type: String,
      required: true,
      default: "inr",
    },

    status: {
      type: String,
      enum: Object.values(TransactionStatus),
      required: true,
    },

    type: {
      type: String,
      enum: Object.values(TransactionType),
      required: true,
    },

    stripeCheckoutSessionId: {
      type: String,
      sparse: true,
      unique: true,
    },

    stripeInvoiceId: {
      type: String,
      sparse: true,
      unique: true,
    },

    stripePaymentIntentId: { type: String, unique: true, sparse: true },

    stripeSubscriptionId: {
      type: String,
    },

    failureReason: {
      type: String,
    },

    paidAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for transaction history and filtering
transactionSchema.index({ companyId: 1, createdAt: -1 });
transactionSchema.index({ status: 1, createdAt: -1 });

export const TransactionModel = mongoose.model<ITransaction>(
  "Transaction",
  transactionSchema,
);
