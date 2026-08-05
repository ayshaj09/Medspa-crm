// Mirrors backend/models/Invoice.js INVOICE_STATUS_VALUES, plus a
// frontend-only "overdue" status the API derives from status + dueDate.
export const STATUS_LABELS = {
  unpaid: 'Unpaid',
  partially_paid: 'Partially Paid',
  paid: 'Paid',
  refunded: 'Refunded',
  overdue: 'Overdue',
};

export const STATUS_TONE = {
  unpaid: 'info',
  partially_paid: 'warning',
  paid: 'success',
  refunded: 'neutral',
  overdue: 'danger',
};

// Mirrors backend/models/PaymentTransaction.js PAYMENT_METHOD_VALUES.
export const PAYMENT_METHODS = ['credit_card', 'cash', 'stripe', 'insurance', 'package_credit'];

export const METHOD_LABELS = {
  credit_card: 'Credit Card',
  cash: 'Cash',
  stripe: 'Stripe',
  insurance: 'Insurance',
  package_credit: 'Package Credit',
};
