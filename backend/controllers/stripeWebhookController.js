import { Invoice, PaymentTransaction } from '../models/index.js';
import { constructWebhookEvent } from '../services/stripeService.js';

/**
 * POST /api/webhooks/stripe
 * Mounted with express.raw() (see server.js) - the body here is a Buffer,
 * not parsed JSON, because signature verification needs the exact bytes
 * Stripe signed.
 */
export async function handleStripeWebhook(req, res) {
  const signature = req.headers['stripe-signature'];

  let event;
  try {
    event = constructWebhookEvent(req.body, signature);
  } catch (err) {
    console.error('[stripe webhook] signature verification failed:', err.message);
    return res.status(400).json({ error: `Webhook signature verification failed: ${err.message}` });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const invoiceId = session.metadata?.invoiceId;

    if (!invoiceId) {
      console.error('[stripe webhook] checkout.session.completed missing metadata.invoiceId');
      return res.status(200).json({ received: true });
    }

    try {
      const invoice = await Invoice.findById(invoiceId);
      if (!invoice) {
        console.error(`[stripe webhook] invoice ${invoiceId} not found`);
        return res.status(200).json({ received: true });
      }

      const amountPaid = (session.amount_total || 0) / 100;

      // stripePaymentIntentId has a unique+sparse index, so a duplicate
      // delivery of the same event throws E11000 here instead of double-
      // crediting the invoice.
      await PaymentTransaction.create({
        workspaceId: invoice.workspaceId,
        invoiceId: invoice._id,
        patientId: invoice.patientId,
        amountPaid,
        paymentMethod: 'stripe',
        stripePaymentIntentId: session.payment_intent,
        notes: 'Paid via Stripe Checkout',
      });

      invoice.amountPaid = Math.min(invoice.totalAmount, invoice.amountPaid + amountPaid);
      invoice.balanceDue = Math.max(0, invoice.totalAmount - invoice.amountPaid);
      invoice.status = invoice.balanceDue === 0 ? 'paid' : 'partially_paid';
      invoice.paymentMethod = 'stripe';
      await invoice.save();
    } catch (err) {
      if (err.code === 11000) {
        console.warn(`[stripe webhook] duplicate event for payment_intent ${session.payment_intent}, ignoring`);
        return res.status(200).json({ received: true });
      }
      console.error('[stripe webhook] failed to record payment:', err);
      return res.status(500).json({ error: 'Failed to record payment' });
    }
  }

  return res.status(200).json({ received: true });
}

export default { handleStripeWebhook };
