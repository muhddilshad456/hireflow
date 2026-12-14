export const TRANSACTION_MESSAGES = {
  // Transaction
  TRANSACTION_CREATED: "Transaction created successfully",
  TRANSACTION_FETCHED: "Transactions fetched successfully",
  TRANSACTION_UPDATED: "Transaction updated successfully",
  TRANSACTION_NOT_FOUND: "Transaction not found",
  TRANSACTION_ALREADY_EXISTS: "Transaction already exists",

  // Transaction Status
  TRANSACTION_SUCCESS: "Transaction completed successfully",
  TRANSACTION_FAILED: "Transaction failed",
  TRANSACTION_CANCELLED: "Transaction was cancelled",
  TRANSACTION_STATUS_UPDATED: "Transaction status updated successfully",
  INVALID_TRANSACTION_STATUS: "Invalid transaction status",

  // Transaction Validation
  INVALID_TRANSACTION_ID: "Invalid transaction ID",
  INVALID_TRANSACTION_AMOUNT: "Invalid transaction amount",
  INVALID_TRANSACTION_FILTER: "Invalid transaction filter",
  INVALID_DATE_RANGE: "Invalid date range",
  INVALID_PAGINATION: "Invalid pagination parameters",

  // Transaction Access
  TRANSACTION_ACCESS_DENIED:
    "You are not authorized to access this transaction",
  TRANSACTIONS_ACCESS_DENIED:
    "You are not authorized to access these transactions",

  // Transaction History
  TRANSACTION_HISTORY_FETCHED: "Transaction history fetched successfully",
  NO_TRANSACTIONS_FOUND: "No transactions found",

  // Stripe / Payment
  PAYMENT_INTENT_NOT_FOUND: "Payment intent not found",
  STRIPE_SESSION_NOT_FOUND: "Stripe checkout session not found",
  PAYMENT_VERIFICATION_FAILED: "Payment verification failed",
  PAYMENT_PROCESSING_FAILED: "Payment processing failed",
  PAYMENT_ALREADY_PROCESSED: "Payment has already been processed",

  // General Errors
  TRANSACTION_CREATION_FAILED: "Failed to create transaction",
  TRANSACTION_FETCH_FAILED: "Failed to fetch transactions",
  TRANSACTION_UPDATE_FAILED: "Failed to update transaction",
};
