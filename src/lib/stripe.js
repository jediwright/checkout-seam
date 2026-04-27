import { loadStripe } from '@stripe/stripe-js'

// Stripe publishable key — set VITE_STRIPE_PUBLISHABLE_KEY in .env.local
// Falls back to a placeholder so the UI renders without crashing in dev
const key = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ?? 'pk_test_placeholder'

export const stripePromise = loadStripe(key)
