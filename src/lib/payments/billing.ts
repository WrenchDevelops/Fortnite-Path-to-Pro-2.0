import 'server-only';

import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { existingCustomerForUser, stripeClient } from './stripe-server';

function customerId(value: string | { id: string } | null) {
  return typeof value === 'string' ? value : value?.id || null;
}

async function customerForUserOrThrow(uid: string) {
  const customer = await existingCustomerForUser(uid);
  if (!customer) throw new Error('No billing account is connected.');
  return customer;
}

async function ownedSubscription(uid: string, subscriptionId: string) {
  if (!/^sub_[A-Za-z0-9]+$/.test(subscriptionId)) throw new Error('Subscription was not found.');
  const stripe = stripeClient();
  const customer = await customerForUserOrThrow(uid);
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  if (customerId(subscription.customer) !== customer) throw new Error('Subscription was not found.');
  return { stripe, customer, subscription };
}

export async function createPaymentMethodSetup(uid: string) {
  const stripe = stripeClient();
  const customer = await customerForUserOrThrow(uid);
  const intent = await stripe.setupIntents.create({
    customer,
    usage: 'off_session',
    automatic_payment_methods: { enabled: true },
  }, { idempotencyKey: `path-to-pro-setup-${uid}-${Date.now()}` });
  if (!intent.client_secret) throw new Error('Payment method setup is unavailable.');
  return intent.client_secret;
}

export async function updateBillingCustomer(uid: string, input: {
  name?: string;
  email?: string;
  phone?: string;
  address?: { line1?: string; line2?: string; city?: string; state?: string; postal_code?: string; country?: string };
}) {
  const stripe = stripeClient();
  const customer = await customerForUserOrThrow(uid);
  const value = {
    ...(typeof input.name === 'string' ? { name: input.name.trim().slice(0, 120) } : {}),
    ...(typeof input.email === 'string' ? { email: input.email.trim().slice(0, 254) } : {}),
    ...(typeof input.phone === 'string' ? { phone: input.phone.trim().slice(0, 40) } : {}),
    ...(input.address ? { address: input.address } : {}),
  };
  return stripe.customers.update(customer, value);
}

export async function setDefaultPaymentMethod(uid: string, paymentMethodId: string) {
  const stripe = stripeClient();
  const customer = await customerForUserOrThrow(uid);
  const method = await stripe.paymentMethods.retrieve(paymentMethodId);
  if (customerId(method.customer) !== customer) throw new Error('Payment method was not found.');
  return stripe.customers.update(customer, { invoice_settings: { default_payment_method: paymentMethodId } });
}

export async function removePaymentMethod(uid: string, paymentMethodId: string) {
  const stripe = stripeClient();
  const customer = await customerForUserOrThrow(uid);
  const method = await stripe.paymentMethods.retrieve(paymentMethodId);
  if (customerId(method.customer) !== customer) throw new Error('Payment method was not found.');
  return stripe.paymentMethods.detach(paymentMethodId);
}

export async function changeSubscriptionCancellation(uid: string, subscriptionId: string, cancel: boolean) {
  const { stripe, subscription } = await ownedSubscription(uid, subscriptionId);
  return stripe.subscriptions.update(subscription.id, { cancel_at_period_end: cancel });
}

export async function billingSnapshot(uid: string) {
  const stripe = stripeClient();
  const customer = await customerForUserOrThrow(uid);
  const [rawCustomer, cardMethods, bankMethods, subscriptions, invoices] = await Promise.all([
    stripe.customers.retrieve(customer),
    stripe.paymentMethods.list({ customer, type: 'card', limit: 100 }),
    stripe.paymentMethods.list({ customer, type: 'us_bank_account', limit: 100 }),
    stripe.subscriptions.list({ customer, status: 'all', limit: 100, expand: ['data.items.data.price.product'] }),
    stripe.invoices.list({ customer, limit: 50 }),
  ]);
  if (rawCustomer.deleted) throw new Error('Billing account is unavailable.');
  const defaultPaymentMethod = customerId(rawCustomer.invoice_settings.default_payment_method);
  const methods = [...cardMethods.data, ...bankMethods.data].map((method) => ({
    id: method.id,
    type: method.type,
    isDefault: method.id === defaultPaymentMethod,
    card: method.card ? { brand: method.card.brand, last4: method.card.last4, expMonth: method.card.exp_month, expYear: method.card.exp_year } : null,
    bank: method.us_bank_account ? { bankName: method.us_bank_account.bank_name, last4: method.us_bank_account.last4 } : null,
  }));
  return {
    customer: {
      name: rawCustomer.name,
      email: rawCustomer.email,
      phone: rawCustomer.phone,
      address: rawCustomer.address,
    },
    paymentMethods: methods,
    subscriptions: subscriptions.data.map((subscription) => ({
      id: subscription.id,
      status: subscription.status,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      currentPeriodEnd: subscription.items.data[0]?.current_period_end || null,
      items: subscription.items.data.map((item) => ({
        id: item.id,
        priceId: item.price.id,
        amount: item.price.unit_amount,
        currency: item.price.currency,
        interval: item.price.recurring?.interval || null,
        productName: typeof item.price.product === 'object' && !item.price.product.deleted ? item.price.product.name : null,
      })),
    })),
    invoices: invoices.data.map((invoice) => ({
      id: invoice.id,
      number: invoice.number,
      status: invoice.status,
      created: invoice.created,
      periodStart: invoice.period_start,
      periodEnd: invoice.period_end,
      subtotal: invoice.subtotal,
      total: invoice.total,
      amountPaid: invoice.amount_paid,
      currency: invoice.currency,
      description: invoice.description,
    })),
  };
}

export async function billingInvoice(uid: string, invoiceId: string) {
  const stripe = stripeClient();
  const customer = await customerForUserOrThrow(uid);
  if (!/^in_[A-Za-z0-9]+$/.test(invoiceId)) throw new Error('Invoice was not found.');
  const invoice = await stripe.invoices.retrieve(invoiceId, { expand: ['lines.data.price.product'] });
  if (customerId(invoice.customer) !== customer) throw new Error('Invoice was not found.');
  return {
    id: invoice.id,
    number: invoice.number,
    status: invoice.status,
    created: invoice.created,
    subtotal: invoice.subtotal,
    total: invoice.total,
    amountPaid: invoice.amount_paid,
    currency: invoice.currency,
    customer: { name: invoice.customer_name, email: invoice.customer_email, address: invoice.customer_address },
    lines: invoice.lines.data.map((line) => ({ description: line.description, amount: line.amount, quantity: line.quantity, period: line.period })),
  };
}
