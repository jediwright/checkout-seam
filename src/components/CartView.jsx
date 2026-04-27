import { useCartItems, useCartSubtotal } from '../hooks/useYjs'
import { cartRemove, cartUpdateAmount, cartClear } from '../store/ydoc'
import { applyVolumeDiscount } from '../data/pricing'

export function CartView({ products, onContinueShopping, onOpenCuttingTable, onCheckout }) {
  const items = useCartItems()
  const subtotal = useCartSubtotal()
  const { discount, total, discountInfo } = applyVolumeDiscount(subtotal)

  const nextThreshold = subtotal < 100 ? 100
    : subtotal < 200 ? 200
    : subtotal < 300 ? 300
    : subtotal < 400 ? 400
    : subtotal < 500 ? 500
    : null

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto text-center py-24">
        <div className="text-6xl mb-5 opacity-30">🛒</div>
        <h2 className="text-xl font-bold text-gray-700 mb-2" style={{ fontFamily: 'Georgia, serif' }}>
          Your cart is empty
        </h2>
        <p className="text-gray-500 text-sm mb-7">
          Browse the catalog and add some fabrics to get started.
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

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-baseline justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900" style={{ fontFamily: 'Georgia, serif' }}>
          Shopping Cart
        </h2>
        <button
          onClick={cartClear}
          className="text-xs text-gray-400 hover:text-red-500 transition-colors"
        >
          Clear all
        </button>
      </div>

      {/* Line items */}
      <div className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-sm mb-5">
        <div className="divide-y divide-stone-100">
          {items.map((item, i) => {
            const product = products[item.product_code]
            const colorObj = product?.colors.find(c => c.name === item.color)
            const lineTotal = item.is_swatch ? 1.00 : item.price_at_add * item.amount
            return (
              <div key={i} className="flex items-center gap-4 p-4 hover:bg-stone-50 transition-colors">
                {/* Color swatch preview */}
                <div
                  className="w-12 h-12 rounded-lg shrink-0 border border-stone-200"
                  style={{ backgroundColor: colorObj?.hex ?? '#d1cdc7' }}
                />

                {/* Product info */}
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-gray-900 text-sm truncate">
                    {product?.name ?? item.product_code}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {item.color}
                    {item.is_swatch && (
                      <span className="ml-2 text-purple-600 font-medium">Swatch</span>
                    )}
                  </div>
                </div>

                {/* Quantity */}
                {item.is_swatch ? (
                  <div className="text-sm text-gray-400 w-24 text-center">1 swatch</div>
                ) : (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => item.amount > 1 ? cartUpdateAmount(i, item.amount - 1) : cartRemove(i)}
                      className="w-7 h-7 rounded bg-stone-100 hover:bg-stone-200 text-gray-600 text-sm flex items-center justify-center transition-colors"
                    >−</button>
                    <span className="w-10 text-center text-sm font-medium tabular-nums">
                      {item.amount}
                    </span>
                    <button
                      onClick={() => cartUpdateAmount(i, item.amount + 1)}
                      className="w-7 h-7 rounded bg-stone-100 hover:bg-stone-200 text-gray-600 text-sm flex items-center justify-center transition-colors"
                    >+</button>
                  </div>
                )}

                {/* Price */}
                <div className="text-sm font-semibold text-gray-900 w-16 text-right tabular-nums shrink-0">
                  ${lineTotal.toFixed(2)}
                </div>

                {/* Remove */}
                <button
                  onClick={() => cartRemove(i)}
                  className="text-stone-300 hover:text-red-400 transition-colors text-lg leading-none shrink-0 w-6 text-center"
                >×</button>
              </div>
            )
          })}
        </div>
      </div>

      {/* Order summary */}
      <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3 mb-5">
        <h3 className="font-semibold text-gray-800 text-sm">Order Summary</h3>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between text-gray-600">
            <span>Subtotal ({items.length} item{items.length !== 1 ? 's' : ''})</span>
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

          {/* Next threshold nudge */}
          {nextThreshold && (
            <div className="text-xs text-amber-700 bg-amber-50 px-3 py-2 rounded-lg border border-amber-100">
              Add ${(nextThreshold - subtotal).toFixed(2)} more for a volume discount
              {nextThreshold === 100 && ' ($5 off)'}
              {nextThreshold === 200 && ' ($10 off)'}
              {nextThreshold === 300 && ' ($20 off)'}
              {nextThreshold === 400 && ' ($40 off)'}
              {nextThreshold === 500 && ' (10% off)'}
            </div>
          )}

          <div className="flex justify-between text-gray-500 text-xs">
            <span>Shipping</span>
            <span>calculated at checkout</span>
          </div>

          <div className="flex justify-between font-bold text-gray-900 text-base pt-2 border-t border-stone-100">
            <span>Order total</span>
            <span>${total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3 flex-wrap">
        <button
          onClick={onContinueShopping}
          className="px-5 py-2.5 border border-stone-300 text-gray-700 rounded-lg text-sm hover:bg-stone-50 transition-colors"
        >
          ← Continue Shopping
        </button>
        <button
          onClick={onOpenCuttingTable}
          className="px-5 py-2.5 border border-amber-300 bg-amber-50 text-amber-800 rounded-lg text-sm font-medium hover:bg-amber-100 transition-colors flex items-center gap-2"
        >
          ✂️ Compare on Virtual Cutting Table
        </button>
        <button
          onClick={onCheckout}
          className="flex-1 py-2.5 bg-amber-800 hover:bg-amber-700 text-white rounded-lg text-sm font-semibold transition-colors"
        >
          Checkout →
        </button>
      </div>
    </div>
  )
}
