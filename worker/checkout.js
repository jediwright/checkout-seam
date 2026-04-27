/**
 * worker/checkout.js — Cloudflare Worker Alternative
 *
 * Drop-in alternative to api/checkout.js for Cloudflare Workers deployment.
 * Same logic, different runtime API.
 *
 * Deploy with: wrangler deploy
 * Set secret:  wrangler secret put STRIPE_SECRET_KEY
 *
 * wrangler.toml:
 *   name = "df2-checkout"
 *   main = "worker/checkout.js"
 *   compatibility_date = "2024-01-01"
 *   [vars]
 *   # STRIPE_SECRET_KEY set via wrangler secret, not here
 */

import Stripe from 'stripe'

function generateOrderId() {
  const year = new Date().getFullYear()
  const seq = String(Math.floor(10000 + Math.random() * 90000))
  return `DF-${year}-${seq}`
}

function estimatedDelivery() {
  const now = new Date()
  const from = new Date(now)
  const to = new Date(now)
  from.setDate(from.getDate() + 3)
  to.setDate(to.getDate() + 6)
  const fmt = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return `${fmt(from)}–${fmt(to)}, ${to.getFullYear()}`
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  }
}

addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request))
})

async function handleRequest(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders() })
  }

  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: corsHeaders(),
    })
  }

  let body
  try {
    body = await request.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400, headers: corsHeaders(),
    })
  }

  const { payment_method_id, items, shipping, total } = body ?? {}

  if (!payment_method_id || !items?.length || !shipping || !total) {
    return new Response(JSON.stringify({ error: 'Missing required fields', code: 'invalid_request' }), {
      status: 400, headers: corsHeaders(),
    })
  }

  const stripeKey = globalThis.STRIPE_SECRET_KEY
  if (!stripeKey) {
    return new Response(JSON.stringify({ error: 'Server configuration error', code: 'configuration_error' }), {
      status: 500, headers: corsHeaders(),
    })
  }

  const stripe = new Stripe(stripeKey, { apiVersion: '2024-12-18.acacia' })

  try {
    const amountCents = Math.round(total * 100)

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountCents,
      currency: 'usd',
      payment_method: payment_method_id,
      confirm: true,
      automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
      description: `DistinctiveFabric order — ${items.length} item(s)`,
      shipping: {
        name: shipping.name,
        address: {
          line1: shipping.street,
          city: shipping.city,
          state: shipping.state,
          postal_code: shipping.zip,
          country: shipping.country,
        },
      },
    })

    if (paymentIntent.status !== 'succeeded') {
      return new Response(JSON.stringify({
        error: `Payment status: ${paymentIntent.status}`,
        code: 'payment_incomplete',
      }), { status: 402, headers: corsHeaders() })
    }

    return new Response(JSON.stringify({
      order_id: generateOrderId(),
      timestamp: Date.now(),
      total,
      estimated_delivery: estimatedDelivery(),
      stripe_payment_intent_id: paymentIntent.id,
    }), { status: 200, headers: corsHeaders() })

  } catch (err) {
    if (err.type === 'StripeCardError') {
      return new Response(JSON.stringify({ error: err.message, code: err.code ?? 'card_error' }), {
        status: 402, headers: corsHeaders(),
      })
    }
    return new Response(JSON.stringify({ error: 'Payment processing failed', code: 'server_error' }), {
      status: 500, headers: corsHeaders(),
    })
  }
}
