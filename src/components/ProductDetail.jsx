import { useState } from 'react'
import { cartAdd } from '../store/ydoc'

const STOCK_LABEL = {
  in_stock:      { label: 'In Stock',                       dot: 'bg-green-500',  pill: 'bg-green-100 text-green-800'  },
  on_demand:     { label: 'On Demand · ships in 1–2 weeks', dot: 'bg-yellow-400', pill: 'bg-yellow-100 text-yellow-800' },
  special_order: { label: 'Special Order',                  dot: 'bg-purple-400', pill: 'bg-purple-100 text-purple-800' },
}

/**
 * ProductDetail — port of zoomcolor.php concept.
 *
 * Large color preview block on the left.
 * Color variant grid (swatches + name) on the right — the "zoom color" grid.
 * Full description, fiber, width, pricing, add-to-cart below.
 */
export function ProductDetail({ product, onBack, initialColor = null }) {
  const availableColors = product.colors.filter(
    c => c.stock_status !== 'special_order' || product.colors.length < 4
  )

  const [selectedColor, setSelectedColor] = useState(
    initialColor
      ? (product.colors.find(c => c.name === initialColor) ?? product.colors[0])
      : (product.colors.find(c => c.stock_status === 'in_stock') ?? product.colors[0])
  )
  const [amount, setAmount] = useState(1)
  const [addedFeedback, setAddedFeedback] = useState(null) // 'cart' | 'swatch'

  function handleAdd(isSwatch) {
    if (!selectedColor) return
    cartAdd({
      product_code: product.code,
      color: selectedColor.name,
      hex: selectedColor.hex,
      amount: isSwatch ? 1 : amount,
      is_swatch: isSwatch,
      price_at_add: product.clearance_price ?? product.price,
    })
    setAddedFeedback(isSwatch ? 'swatch' : 'cart')
    setTimeout(() => setAddedFeedback(null), 2000)
  }

  const stockInfo = selectedColor ? STOCK_LABEL[selectedColor.stock_status] : null
  const displayPrice = product.clearance_price ?? product.price

  return (
    <div className="max-w-5xl mx-auto">
      {/* Breadcrumb */}
      <nav className="mb-5 text-sm text-gray-400 flex items-center gap-1.5">
        <button onClick={onBack} className="hover:text-amber-700 transition-colors">
          Catalog
        </button>
        <span>/</span>
        <span className="text-gray-700">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_440px] gap-8">
        {/* ── Left: color preview ── */}
        <div className="space-y-4">
          {/* Large color block */}
          <div
            className="w-full rounded-xl transition-colors duration-300 relative overflow-hidden"
            style={{
              backgroundColor: selectedColor?.hex ?? '#d1cdc7',
              aspectRatio: '4/3',
            }}
          >
            {/* Texture overlay — subtle noise to give fabric feel */}
            <div
              className="absolute inset-0 opacity-[0.06]"
              style={{
                backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 200 200\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.9\' numOctaves=\'4\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23n)\'/%3E%3C/svg%3E")',
              }}
            />
            {/* Color name overlay */}
            <div className="absolute bottom-4 left-4 right-4">
              {selectedColor && (
                <div className="inline-flex items-center gap-2 bg-black/30 text-white text-sm px-3 py-1.5 rounded-full backdrop-blur-sm">
                  <span
                    className="w-3 h-3 rounded-full border border-white/30"
                    style={{ backgroundColor: selectedColor.hex }}
                  />
                  {selectedColor.name}
                  {stockInfo && (
                    <span className={`text-xs px-2 py-0.5 rounded-full ${stockInfo.pill}`}>
                      {stockInfo.label}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ── Zoomcolor grid — the color variant grid from zoomcolor.php ── */}
          <div>
            <div className="text-xs font-semibold text-stone-400 uppercase tracking-widest mb-2">
              Available Colors ({product.colors.length})
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {product.colors.map(c => {
                const isSelected = selectedColor?.name === c.name
                const isSpecial = c.stock_status === 'special_order'
                return (
                  <button
                    key={c.name}
                    onClick={() => setSelectedColor(c)}
                    className={`group flex flex-col items-center gap-1 p-2 rounded-lg transition-all text-left ${
                      isSelected
                        ? 'bg-stone-100 ring-2 ring-amber-400 ring-offset-1'
                        : 'hover:bg-stone-50'
                    }`}
                    title={c.name}
                  >
                    <div
                      className="w-full rounded aspect-square relative"
                      style={{
                        backgroundColor: c.hex,
                        border: (c.hex === '#ffffff' || c.hex === '#ffffe0') ? '1px solid #e5e7eb' : 'none',
                      }}
                    >
                      {isSpecial && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-white/60 text-xs">SO</span>
                        </div>
                      )}
                    </div>
                    <span className="text-xs text-gray-600 leading-tight text-center line-clamp-2 w-full">
                      {c.name}
                    </span>
                    <span className={`w-1.5 h-1.5 rounded-full ${STOCK_LABEL[c.stock_status]?.dot ?? 'bg-gray-300'}`} />
                  </button>
                )
              })}
            </div>
            <div className="flex flex-wrap gap-3 mt-3 text-xs text-gray-400">
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 bg-green-500 rounded-full" />In stock</span>
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 bg-yellow-400 rounded-full" />On demand</span>
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 bg-purple-400 rounded-full" />Special order</span>
            </div>
          </div>
        </div>

        {/* ── Right: product info + add to cart ── */}
        <div className="space-y-5">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 leading-tight" style={{ fontFamily: 'Georgia, serif' }}>
              {product.name}
            </h1>
            <div className="flex flex-wrap gap-3 mt-2 text-sm text-gray-500">
              <span>{product.fiber}</span>
              {product.width_inches && (
                <>
                  <span className="text-gray-300">·</span>
                  <span>{product.width_inches}&quot; wide</span>
                </>
              )}
            </div>
          </div>

          {/* Price */}
          <div className="flex items-baseline gap-3">
            {product.clearance_price ? (
              <>
                <span className="text-lg text-gray-400 line-through">${product.price.toFixed(2)}</span>
                <span className="text-3xl font-bold text-red-700">${product.clearance_price.toFixed(2)}</span>
                <span className="text-sm text-gray-500">/{product.unit}</span>
                <span className="ml-1 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-semibold">CLEARANCE</span>
              </>
            ) : (
              <>
                <span className="text-3xl font-bold text-gray-900">${product.price.toFixed(2)}</span>
                <span className="text-sm text-gray-500">/{product.unit}</span>
              </>
            )}
          </div>

          {/* Description */}
          <p className="text-sm text-gray-700 leading-relaxed">{product.description}</p>

          <hr className="border-stone-200" />

          {/* Quantity selector */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-gray-700 w-16">Yards</label>
              <div className="flex items-center border border-stone-300 rounded-lg overflow-hidden">
                <button
                  className="w-9 h-9 bg-stone-50 hover:bg-stone-100 text-gray-600 text-lg transition-colors flex items-center justify-center"
                  onClick={() => setAmount(a => Math.max(1, a - 1))}
                >−</button>
                <input
                  type="number"
                  min="1"
                  value={amount}
                  onChange={e => setAmount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 text-center text-sm py-2 border-0 outline-none font-medium"
                />
                <button
                  className="w-9 h-9 bg-stone-50 hover:bg-stone-100 text-gray-600 text-lg transition-colors flex items-center justify-center"
                  onClick={() => setAmount(a => a + 1)}
                >+</button>
              </div>
              <span className="text-sm text-gray-500 font-medium">
                = <strong>${(displayPrice * amount).toFixed(2)}</strong>
              </span>
            </div>

            {/* Add-to-cart buttons */}
            <div className="flex gap-2">
              <button
                disabled={!selectedColor}
                onClick={() => handleAdd(false)}
                className={`flex-1 py-3 px-5 rounded-lg text-sm font-semibold transition-all duration-200 ${
                  addedFeedback === 'cart'
                    ? 'bg-green-600 text-white'
                    : 'bg-amber-800 hover:bg-amber-700 active:bg-amber-900 text-white disabled:opacity-40 disabled:cursor-not-allowed'
                }`}
              >
                {addedFeedback === 'cart' ? '✓ Added to Cart' : 'Add to Cart'}
              </button>
              <button
                disabled={!selectedColor}
                onClick={() => handleAdd(true)}
                className={`py-3 px-4 rounded-lg text-sm font-medium transition-all border ${
                  addedFeedback === 'swatch'
                    ? 'border-green-400 bg-green-50 text-green-700'
                    : 'border-amber-300 text-amber-800 hover:bg-amber-50 disabled:opacity-40 disabled:cursor-not-allowed'
                }`}
                title="Order a fabric swatch sample — $1.00"
              >
                {addedFeedback === 'swatch' ? '✓ Swatch Added' : 'Order Swatch'}
              </button>
            </div>

            <p className="text-xs text-gray-400 leading-relaxed">
              Swatch orders are $1.00 each and ship with your order.
              Volume discounts apply automatically at $100+ — see{' '}
              <a href="#" className="underline hover:text-gray-600">discount schedule</a>.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
