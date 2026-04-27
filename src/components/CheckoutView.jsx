/**
 * CheckoutView — Phase 4
 *
 * The architectural seam of the entire prototype: the one operation that requires
 * a live server connection. Everything else (browsing, cart, VCT) is local-first.
 *
 * Flow:
 *   1. User fills shipping address (pre-filled from saved profile)
 *   2. Stripe CardElement captures payment info
 *   3. On submit: createPaymentMethod → POST /api/checkout → write to Y.js → clear cart
 *   4. On network failure: show error banner, preserve cart
 */

import { useState } from 'react'
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js'
import { useCartItems, useCartSubtotal, useProfile } from '../hooks/useYjs'
import { cartClear, appendOrderHistory, saveProfile } from '../store/ydoc'
import { applyVolumeDiscount } from '../data/pricing'

const CARD_ELEMENT_OPTIONS = {
  style: {
    base: {
      fontSize: '15px',
      color: '#1c1917',
      fontFamily: 'ui-sans-serif, system-ui, sans-serif',
      '::placeholder': { color: '#a8a29e' },
      iconColor: '#92400e',
    },
    invalid: { color: '#dc2626', iconColor: '#dc2626' },
  },
}

export function CheckoutView({ onSuccess, onBack, products }) {
  const stripe = useStripe()
  const elements = useElements()

  const items = useCartItems()
  const subtotal = useCartSubtotal()
  const { discount, total, discountInfo } = applyVolumeDiscount(subtotal)
  const savedProfile = useProfile()

  // Shipping form — pre-fill from saved profile
  const [shipping, setShipping] = useState({
    name:    savedProfile.name    || '',
    street:  savedProfile.street  || '',
    city:    savedProfile.city    || '',
    state:   savedProfile.state   || '',
    zip:     savedProfile.zip     || '',
    country: savedProfile.country || 'US',
  })
  const [saveAddress, setSaveAddress] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState(null)
  const [cardComplete, setCardComplete] = useState(false)

  function handleShippingChange(e) {
    setShipping(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const shippingComplete = shipping.name && shipping.street &&
    shipping.city && shipping.state && shipping.zip && shipping.country

  const canSubmit = stripe && elements && shippingComplete && cardComplete && !processing && items.length > 0

  async function handleSubmit(e) {
    e.preventDefault()
    if (!canSubmit) return

    setProcessing(true)
    setError(null)

    try {
      // Step 1: Create Stripe payment method from card element
      const cardElement = elements.getElement(CardElement)
      const { error: pmError, paymentMethod } = await stripe.createPaymentMethod({
        type: 'card',
        card: cardElement,
        billing_details: { name: shipping.name },
      })

      if (pmError) {
        setError(pmError.message)
        setProcessing(false)
        return
      }

      // Step 2: POST to server
      const requestBody = {
        payment_method_id: paymentMethod.id,
        items: items.map(item => ({
          product_code: item.product_code,
          color:        item.color,
          amount:       item.amount,
          is_swatch:    item.is_swatch,
          price_at_add: item.price_at_add,
        })),
        shipping,
        total,
      }

      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      })

      const data = await response.json()

      if (!response.ok || data.error) {
        setError(data.error ?? 'Payment failed — please try again.')
        setProcessing(false)
        return
      }

      // Step 3: Save address to profile if requested
      if (saveAddress) {
        saveProfile({
          name:    shipping.name,
          street:  shipping.street,
          city:    shipping.city,
          state:   shipping.state,
          zip:     shipping.zip,
          country: shipping.country,
        })
      }

      // Step 4: Write order record to local Y.js profile
      const orderRecord = {
        order_id:               data.order_id,
        timestamp:              data.timestamp ?? Date.now(),
        stripe_payment_intent:  data.stripe_payment_intent_id ?? '',
        items: items.map(item => ({
          product_code: item.product_code,
          color:        item.color,
          hex:          item.hex,
          amount:       item.amount,
          is_swatch:    item.is_swatch,
          price:        item.price_at_add,
        })),
        shipping,
        subtotal,
        discount,
        total,
        estimated_delivery: data.estimated_delivery ?? '',
        status: 'submitted',
      }

      appendOrderHistory(orderRecord)
      cartClear()

      // Step 5: Navigate to confirmation
      onSuccess(orderRecord)

    } catch (err) {
      // Network failure — cart is preserved, nothing was cleared
      setError("Payment couldn't be processed — your cart is saved. Try again when you're back online.")
      setProcessing(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-7">
        <button
          onClick={onBack}
          className="text-sm text-gray-500 hover:text-amber-700 transition-colors flex items-center gap-1"
        >
          ← Cart
        </button>
        <h2 className="text-2xl font-bold text-gray-900" style={{ fontFamily: 'Georgia, serif' }}>
          Checkout
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* ── Order Summary ── */}
        <section className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-stone-100">
            <h3 className="font-semibold text-gray-900">Order Summary</h3>
          </div>
          <div className="divide-y divide-stone-50">
            {items.map((item, i) => {
              const product = products?.[item.product_code]
              const lineTotal = item.is_swatch ? 1.00 : item.price_at_add * item.amount
              return (
                <div key={i} className="flex items-center gap-4 px-5 py-3">
                  <div
                    className="w-9 h-9 rounded-md shrink-0 border border-stone-200"
                    style={{ backgroundColor: item.hex ?? '#d1cdc7' }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-gray-900 truncate">
                      {product?.name ?? item.product_code}
                    </div>
                    <div className="text-xs text-gray-500">
                      {item.color}
                      {item.is_swatch && <span className="ml-2 text-purple-600 font-medium">Swatch</span>}
                    </div>
                  </div>
                  <div className="text-sm text-gray-500 shrink-0">
                    {item.is_swatch ? '1 swatch' : `${item.amount} yd`}
                  </div>
                  <div className="text-sm font-semibold text-gray-900 w-16 text-right tabular-nums shrink-0">
                    ${lineTotal.toFixed(2)}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="px-5 py-4 bg-stone-50 space-y-2 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            {discountInfo && (
              <div className="flex justify-between text-green-700 font-medium">
                <span className="flex items-center gap-1">
                  <span className="text-xs bg-green-100 px-1.5 py-0.5 rounded">Volume discount</span>
                  {discountInfo.label}
                </span>
                <span>−${discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-500 text-xs">
              <span>Shipping</span>
              <span>included</span>
            </div>
            <div className="flex justify-between font-bold text-gray-900 text-base pt-2 border-t border-stone-200">
              <span>Total</span>
              <span>${total.toFixed(2)}</span>
            </div>
          </div>
        </section>

        {/* ── Shipping Address ── */}
        <section className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-stone-100">
            <h3 className="font-semibold text-gray-900">Shipping Address</h3>
          </div>
          <div className="px-5 py-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Full Name</label>
              <input
                name="name"
                value={shipping.name}
                onChange={handleShippingChange}
                placeholder="Jane Smith"
                required
                className="w-full border border-stone-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Street Address</label>
              <input
                name="street"
                value={shipping.street}
                onChange={handleShippingChange}
                placeholder="123 Main St"
                required
                className="w-full border border-stone-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">City</label>
                <input
                  name="city"
                  value={shipping.city}
                  onChange={handleShippingChange}
                  placeholder="Philadelphia"
                  required
                  className="w-full border border-stone-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">State</label>
                <input
                  name="state"
                  value={shipping.state}
                  onChange={handleShippingChange}
                  placeholder="PA"
                  required
                  maxLength={2}
                  className="w-full border border-stone-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent uppercase"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">ZIP Code</label>
                <input
                  name="zip"
                  value={shipping.zip}
                  onChange={handleShippingChange}
                  placeholder="19103"
                  required
                  className="w-full border border-stone-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Country</label>
                <select
                  name="country"
                  value={shipping.country}
                  onChange={handleShippingChange}
                  className="w-full border border-stone-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent bg-white"
                >
                  <option value="US">United States</option>
                  <option value="CA">Canada</option>
                  <option value="GB">United Kingdom</option>
                  <option value="AU">Australia</option>
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={saveAddress}
                onChange={e => setSaveAddress(e.target.checked)}
                className="rounded border-stone-300 text-amber-700 focus:ring-amber-500"
              />
              <span className="text-sm text-gray-600">Save this address for future orders</span>
            </label>
          </div>
        </section>

        {/* ── Payment ── */}
        <section className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">Payment</h3>
            <div className="flex items-center gap-1.5 text-xs text-stone-400">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              Secured by Stripe
            </div>
          </div>
          <div className="px-5 py-5">
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Card Details</label>
            <div className="border border-stone-300 rounded-lg px-3 py-3 focus-within:ring-2 focus-within:ring-amber-500 focus-within:border-transparent transition-all">
              <CardElement
                options={CARD_ELEMENT_OPTIONS}
                onChange={e => setCardComplete(e.complete)}
              />
            </div>
            <p className="mt-2 text-xs text-stone-400">
              Test card: 4242 4242 4242 4242 · any future date · any CVC
            </p>
          </div>
        </section>

        {/* ── Error banner ── */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700 flex items-start gap-3">
            <svg className="w-5 h-5 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {/* ── Submit ── */}
        <button
          type="submit"
          disabled={!canSubmit}
          className={`w-full py-3.5 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
            canSubmit
              ? 'bg-amber-800 hover:bg-amber-700 text-white shadow-sm'
              : 'bg-stone-200 text-stone-400 cursor-not-allowed'
          }`}
        >
          {processing ? (
            <>
              <Spinner />
              Processing…
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Place Order · ${total.toFixed(2)}
            </>
          )}
        </button>

        {/* Seam note — visible in demo */}
        <p className="text-center text-xs text-stone-400 pb-2">
          🔗 This is the only step that requires a network connection.
          Your cart is preserved if the connection fails.
        </p>
      </form>
    </div>
  )
}

function Spinner() {
  return (
    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  )
}
