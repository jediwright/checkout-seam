/**
 * /api/checkout.js — Vercel Serverless Function
 *
 * The only server-side operation in the entire DistinctiveFabric 2.0 prototype.
 * Processes Stripe payment and returns an order record. Stateless — no DB writes.
 * The client owns the order record (written to Y.js/IndexedDB after this returns).
 *
 * Environment variables required:
 *   STRIPE_SECRET_KEY=sk_test_...
 */

import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2024-12-18.acacia',
})

/**
 * Generate a prototype order ID.
 * Format: DF-{year}-{5-digit-random}
 * No database, no counter — random is fine for the prototype.
 */
function generateOrderId() {
  const year = new Date().getFullYear()
  const seq = String(Math.floor(10000 + Math.random() * 90000))
  return `DF-${year}-${seq}`
}

/**
 * Very rough estimated delivery window: 3–6 business days from now.
 */
function estimatedDelivery() {
  const now = new Date()
  const from = new Date(now)
  const to = new Date(now)
  from.setDate(from.getDate() + 3)
  to.setDate(to.getDate() + 6)
  const fmt = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const year = to.getFullYear()
  return `${fmt(from)}–${fmt(to)}, ${year}`
}

export default async function handler(req, res) {
  // CORS for local dev
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { payment_method_id, items, shipping, total } = req.body ?? {}

  // ── Validate request ──────────────────────────────────────────────────────
  if (!payment_method_id || !items?.length || !shipping || !total) {
    return res.status(400).json({
      error: 'Missing required fields',
      code: 'invalid_request',
    })
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    return res.status(500).json({
      error: 'Server configuration error: Stripe key not set',
      code: 'configuration_error',
    })
  }

  try {
    // ── Create and confirm PaymentIntent ─────────────────────────────────────
    const amountCents = Math.round(total * 100)

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountCents,
      currency: 'usd',
      payment_method: payment_method_id,
      confirm: true,
      automatic_payment_methods: {
        enabled: true,
        allow_redirects: 'never',  // test mode: no redirect flows
      },
      description: `DistinctiveFabric order — ${items.length} item(s)`,
      shipping: {
        name: shipping.name,
        address: {
          line1:       shipping.street,
          city:        shipping.city,
          state:       shipping.state,
          postal_code: shipping.zip,
          country:     shipping.country,
        },
      },
      metadata: {
        item_count:    String(items.length),
        prototype:     'df2',
        prototype_note: 'No server-side order storage — client owns the record.',
      },
    })

    if (paymentIntent.status !== 'succeeded') {
      return res.status(402).json({
        error: `Payment status: ${paymentIntent.status}`,
        code: 'payment_incomplete',
      })
    }

    // ── Build and return order record ─────────────────────────────────────────
    const orderId = generateOrderId()

    return res.status(200).json({
      order_id:                orderId,
      timestamp:               Date.now(),
      total,
      estimated_delivery:      estimatedDelivery(),
      stripe_payment_intent_id: paymentIntent.id,
    })

  } catch (err) {
    // Stripe errors have a `type` and `code` field
    if (err.type === 'StripeCardError') {
      return res.status(402).json({
        error: err.message,
        code:  err.code ?? 'card_error',
      })
    }

    console.error('[checkout] Stripe error:', err)
    return res.status(500).json({
      error: 'Payment processing failed',
      code:  'server_error',
    })
  }
}
