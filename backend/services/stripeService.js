import Stripe from 'stripe';

let client = null;

/**
 * Lazily instantiated so a missing STRIPE_SECRET_KEY only breaks the
 * Stripe-specific routes, not the whole server on boot.
 */
function getClient() {
  if (client) return client;
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY is not set');
  }
  client = new Stripe(process.env.STRIPE_SECRET_KEY);
  return client;
}

/**
 * Creates a Checkout Session for the outstanding balance on an invoice.
 * payment_method_types is intentionally omitted so Stripe can offer the
 * patient whichever methods are enabled/eligible in the Dashboard.
 */
export async function createInvoiceCheckoutSession({ invoice, patient, workspace }) {
  const stripe = getClient();
  const currency = (workspace?.currency || 'USD').toLowerCase();
  const amount = Math.round(invoice.balanceDue * 100);
  const adminAppUrl = process.env.ADMIN_APP_URL || 'http://localhost:5174';

  return stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: patient?.email || undefined,
    line_items: [
      {
        price_data: {
          currency,
          unit_amount: amount,
          product_data: {
            name: (invoice.lineItems || []).map((li) => li.description).join(', ') || 'Balance due',
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      invoiceId: invoice._id.toString(),
      workspaceId: workspace._id.toString(),
    },
    success_url: `${adminAppUrl}/admin/invoices?stripe=success`,
    cancel_url: `${adminAppUrl}/admin/invoices?stripe=cancelled`,
  });
}

export function constructWebhookEvent(rawBody, signature) {
  const stripe = getClient();
  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    throw new Error('STRIPE_WEBHOOK_SECRET is not set');
  }
  return stripe.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET);
}

export default { createInvoiceCheckoutSession, constructWebhookEvent };
