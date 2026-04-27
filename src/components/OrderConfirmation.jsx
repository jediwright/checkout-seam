/**
 * OrderConfirmation — Phase 4
 *
 * Shown after successful checkout. Reads from the orderRecord passed in
 * (which was just written to Y.js). No server call needed.
 */

export function OrderConfirmation({ order, onViewOrders, onContinueShopping, products }) {
  if (!order) return null

  const date = new Date(order.timestamp).toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric',
  })

  function copyOrderId() {
    navigator.clipboard?.writeText(order.order_id).catch(() => {})
  }

  return (
    <div className="max-w-2xl mx-auto">
      {/* Success header */}
      <div className="text-center py-10">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full mb-4">
          <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-1" style={{ fontFamily: 'Georgia, serif' }}>
          Order Confirmed!
        </h2>
        <p className="text-gray-500 text-sm">
          Thanks for your order. We'll get it shipped right out.
        </p>
      </div>

      {/* Order ID card */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl px-6 py-5 mb-5 text-center">
        <div className="text-xs text-amber-700 font-medium mb-1.5">Order ID</div>
        <div className="flex items-center justify-center gap-3">
          <span className="text-2xl font-bold text-amber-900 tracking-wide font-mono">
            {order.order_id}
          </span>
          <button
            onClick={copyOrderId}
            title="Copy order ID"
            className="text-amber-600 hover:text-amber-800 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
            </svg>
          </button>
        </div>
        <div className="text-xs text-amber-700 mt-2">{date}</div>
        {order.estimated_delivery && (
          <div className="text-sm text-amber-800 font-medium mt-1">
            Estimated delivery: {order.estimated_delivery}
          </div>
        )}
      </div>

      {/* Items */}
      <div className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-sm mb-5">
        <div className="px-5 py-4 border-b border-stone-100">
          <h3 className="font-semibold text-gray-900 text-sm">Items Ordered</h3>
        </div>
        <div className="divide-y divide-stone-50">
          {order.items.map((item, i) => {
            const product = products?.[item.product_code]
            const lineTotal = item.is_swatch ? 1.00 : item.price * item.amount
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
        <div className="px-5 py-4 bg-stone-50 space-y-1.5 text-sm">
          <div className="flex justify-between text-gray-600">
            <span>Subtotal</span>
            <span>${order.subtotal.toFixed(2)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-green-700">
              <span>Volume discount</span>
              <span>−${order.discount.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-gray-900 pt-1.5 border-t border-stone-200">
            <span>Total paid</span>
            <span>${order.total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Shipping address */}
      <div className="bg-white border border-stone-200 rounded-xl px-5 py-4 mb-6 text-sm">
        <div className="font-semibold text-gray-900 mb-2">Ships to</div>
        <div className="text-gray-600 space-y-0.5">
          <div>{order.shipping.name}</div>
          <div>{order.shipping.street}</div>
          <div>{order.shipping.city}, {order.shipping.state} {order.shipping.zip}</div>
          <div>{order.shipping.country}</div>
        </div>
      </div>

      {/* Local-first note */}
      <div className="bg-stone-50 border border-stone-200 rounded-xl px-5 py-3 mb-6 flex items-start gap-3 text-xs text-stone-500">
        <span className="text-base mt-0.5">💾</span>
        <span>
          This order record is saved locally to your device via IndexedDB.
          It's available offline — no account needed.
        </span>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={onViewOrders}
          className="flex-1 py-2.5 border border-stone-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-stone-50 transition-colors"
        >
          View All Orders
        </button>
        <button
          onClick={onContinueShopping}
          className="flex-1 py-2.5 bg-amber-800 text-white rounded-lg text-sm font-semibold hover:bg-amber-700 transition-colors"
        >
          Continue Shopping
        </button>
      </div>
    </div>
  )
}
