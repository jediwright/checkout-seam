/**
 * OrdersView — Phase 4
 *
 * Port of account.php order table. Reads entirely from local Y.js profile.
 * Works fully offline — no server needed after order confirmation.
 */

import { useOrderHistory } from '../hooks/useYjs'

export function OrdersView({ onContinueShopping, products }) {
  const orders = useOrderHistory()

  if (orders.length === 0) {
    return (
      <div className="max-w-3xl mx-auto text-center py-24">
        <div className="text-5xl mb-5 opacity-30">📦</div>
        <h2 className="text-xl font-bold text-gray-700 mb-2" style={{ fontFamily: 'Georgia, serif' }}>
          No orders yet
        </h2>
        <p className="text-gray-500 text-sm mb-7">
          Your order history will appear here after your first purchase.
        </p>
        <button
          onClick={onContinueShopping}
          className="px-7 py-2.5 bg-amber-800 text-white rounded-lg text-sm font-semibold hover:bg-amber-700 transition-colors"
        >
          Browse Fabrics
        </button>
      </div>
    )
  }

  // Sort newest first
  const sorted = [...orders].sort((a, b) => b.timestamp - a.timestamp)

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-baseline justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900" style={{ fontFamily: 'Georgia, serif' }}>
          My Orders
        </h2>
        <div className="flex items-center gap-1.5 text-xs text-stone-400">
          <span className="w-2 h-2 rounded-full bg-green-400 inline-block" />
          Stored locally · works offline
        </div>
      </div>

      <div className="space-y-4">
        {sorted.map((order, i) => (
          <OrderCard key={order.order_id ?? i} order={order} products={products} />
        ))}
      </div>

      <div className="mt-8 text-center">
        <button
          onClick={onContinueShopping}
          className="px-6 py-2.5 border border-stone-300 text-gray-700 rounded-lg text-sm hover:bg-stone-50 transition-colors"
        >
          ← Continue Shopping
        </button>
      </div>
    </div>
  )
}

function OrderCard({ order, products }) {
  const date = new Date(order.timestamp).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  })

  const statusColors = {
    submitted: 'bg-blue-50 text-blue-700',
    shipped:   'bg-amber-50 text-amber-700',
    delivered: 'bg-green-50 text-green-700',
  }
  const statusClass = statusColors[order.status] ?? 'bg-stone-100 text-stone-600'

  return (
    <div className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-sm">
      {/* Header row */}
      <div className="px-5 py-4 flex items-center justify-between gap-4 border-b border-stone-100">
        <div className="flex items-center gap-4 flex-wrap">
          <div>
            <div className="text-xs text-stone-400 mb-0.5">Order ID</div>
            <div className="font-mono font-bold text-gray-900 text-sm">{order.order_id}</div>
          </div>
          <div>
            <div className="text-xs text-stone-400 mb-0.5">Date</div>
            <div className="text-sm text-gray-700">{date}</div>
          </div>
          <div>
            <div className="text-xs text-stone-400 mb-0.5">Total</div>
            <div className="text-sm font-semibold text-gray-900 tabular-nums">${order.total.toFixed(2)}</div>
          </div>
        </div>
        <span className={`shrink-0 text-xs font-medium px-2.5 py-1 rounded-full capitalize ${statusClass}`}>
          {order.status}
        </span>
      </div>

      {/* Items row */}
      <div className="px-5 py-3">
        <div className="flex flex-wrap gap-2">
          {order.items.map((item, i) => {
            const product = products?.[item.product_code]
            return (
              <div key={i} className="flex items-center gap-2 bg-stone-50 rounded-lg px-3 py-1.5">
                <div
                  className="w-4 h-4 rounded shrink-0 border border-stone-200"
                  style={{ backgroundColor: item.hex ?? '#d1cdc7' }}
                />
                <span className="text-xs text-gray-700 font-medium">
                  {product?.name ?? item.product_code}
                </span>
                <span className="text-xs text-gray-400">
                  {item.is_swatch ? 'swatch' : `${item.amount} yd`}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Shipping */}
      {order.shipping && (
        <div className="px-5 pb-4 text-xs text-stone-400">
          Shipped to {order.shipping.name} · {order.shipping.city}, {order.shipping.state}
          {order.estimated_delivery && (
            <span className="ml-3 text-amber-700 font-medium">
              Est. delivery: {order.estimated_delivery}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
