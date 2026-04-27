# checkout-seam

A local-first e-commerce prototype demonstrating deliberate network boundary design.

Built as a conference talk artifact and Pattern Commons entry for [Systems of Thought](https://systemsofthought.com).

**Live demo:** [checkout-seam.vercel.app](https://checkout-seam.vercel.app)

---

## The architectural argument

Every operation in this app runs offline from local IndexedDB — catalog browsing, search, cart management, the Virtual Cutting Table layout tool — except one: payment processing.

That one operation is the checkout seam.

    client (Y.js/IndexedDB) ──POST──▶ server (Stripe) ──response──▶ client (Y.js/IndexedDB)

The server is stateless. It processes the transaction and returns. The client owns the order record. If the POST fails, the cart is preserved — the user lost nothing. The server never needs to be consulted again after order confirmation.

This is deliberate scoping of what crosses the network boundary. Not local-first as a constraint, but local-first as a design decision — with an honest accounting of the one operation that is irreducibly server-dependent.

---

## Stack

- **Y.js** — CRDT-based shared data types, all app state
- **y-indexeddb** — automatic persistence to IndexedDB, survives tab close and device restart
- **React + Vite** — UI and build
- **Tailwind CSS v4** — styling
- **Stripe** — payment processing (test mode)
- **Vercel** — serverless checkout endpoint and static hosting

---

## What works offline

- Full fabric catalog (30 products, 8 categories)
- Color-aware search
- Cart management with volume discount tiers
- Virtual Cutting Table — drag-and-drop fabric layout tool
- Order history — reads from local Y.js profile after first order

## What requires a network connection

- Checkout — one POST to /api/checkout, then never again

---

## Demo path

1. Browse catalog — add fabrics to cart
2. Arrange on Virtual Cutting Table — close browser — reopen — arrangement preserved
3. Open cart — click Checkout
4. Fill shipping address and enter Stripe test card 4242 4242 4242 4242
5. Place Order — confirmation screen with order ID
6. View My Orders — reads from local IndexedDB
7. Kill network — My Orders still loads
8. Refresh — order history persists

The network is only required for step 5.

---

## Setup

Clone the repo, install dependencies, copy the env template, and add your Stripe test keys:

    git clone https://github.com/jediwright/checkout-seam.git
    cd checkout-seam
    npm install
    cp .env.example .env.local

For the checkout endpoint to work locally, use `vercel dev` instead of `npm run dev` — it runs both the Vite frontend and the /api/checkout serverless function together.

### Stripe test cards

| Card | Result |
|------|--------|
| 4242 4242 4242 4242 | Success |
| 4000 0000 0000 9995 | Decline |
| 4000 0025 0000 3155 | Requires 3DS |

Expiry: any future date. CVC: any 3 digits.

---

## Deploy to Vercel

1. Fork or clone this repo
2. Import to vercel.com/new
3. Add environment variables: VITE_STRIPE_PUBLISHABLE_KEY and STRIPE_SECRET_KEY
4. Deploy

Every push to main triggers an automatic redeploy.

---

## Pattern Commons

The checkout seam is documented as a reusable architectural pattern.

**Problem:** Local-first applications need to handle operations that are irreducibly server-dependent — payment processing, identity verification, legal record creation — without compromising the offline-first guarantee for everything else.

**Solution:** Identify the minimum server-dependent surface. Scope it explicitly. Design the error state so the client loses nothing on failure — cart preserved, state intact, retry possible. Write the server result back to local state immediately on success. The server remains stateless; the client owns the record.

**Applicability:** Any local-first application with a payment, authentication, or compliance boundary.

---

## Part of Systems of Thought

This prototype is a companion artifact to writing published at systemsofthought.com on governance, structure, and the architecture of collective thought.

The local-first ecommerce series explores what it means to design systems that work for users first — where data lives with the person it belongs to, server dependency is scoped to operations that genuinely require it, and the architecture makes its constraints honest.

---

## Known Limitations

- **Not optimized for mobile** — designed and tested for desktop browsers. Tailwind's default responsive utilities are in place but no mobile-specific layout work has been done. Planned for a future phase.
- **No real payment processing** — Stripe test mode only. Not production-ready.
- **No email confirmation** — order record lives locally; no server-side order storage or email receipt.
- **Shipping cost not calculated** — shown as "included" in the UI; real shipping integration is out of scope for this prototype.

---

## License

MIT — see LICENSE
