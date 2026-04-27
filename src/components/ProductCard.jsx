import { useState } from 'react'
import { ColorSwatchRow } from './ColorSwatch'

/**
 * ProductCard — used in the catalog grid.
 *
 * Two modes:
 *   normal:       shows product with first color active, all swatches below
 *   color-match:  called with matchedColors when search found specific colors;
 *                 shows the matched colors highlighted, mimics zoomcolor.php behavior
 */
export function ProductCard({ product, onSelect, matchedColors = null }) {
  const displayColors = matchedColors ?? product.colors
  const [activeColor, setActiveColor] = useState(displayColors[0] ?? null)

  const isOnClearance = product.clearance_price != null
  const isColorMatch = matchedColors !== null

  return (
    <div
      className="bg-white border border-stone-200 rounded-lg overflow-hidden cursor-pointer hover:shadow-lg hover:-translate-y-0.5 transition-all duration-150 group flex flex-col"
      onClick={() => onSelect?.(product)}
    >
      {/* Color block image area */}
      <div
        className="relative w-full transition-colors duration-200"
        style={{
          backgroundColor: activeColor?.hex ?? '#d1cdc7',
          aspectRatio: '1 / 1',
        }}
      >
        {/* Color match badge */}
        {isColorMatch && (
          <div className="absolute top-2 left-2 bg-black/50 text-white text-xs px-1.5 py-0.5 rounded-full backdrop-blur-sm">
            {matchedColors.length} color{matchedColors.length > 1 ? 's' : ''}
          </div>
        )}

        {/* Clearance ribbon */}
        {isOnClearance && (
          <div className="absolute top-2 right-2 bg-red-600 text-white text-xs px-2 py-0.5 rounded-full font-semibold">
            SALE
          </div>
        )}

        {/* Subtle product code watermark */}
        <div className="absolute bottom-1 right-2 text-white/20 text-xs font-mono select-none">
          {product.code}
        </div>
      </div>

      {/* Card body */}
      <div className="p-3 flex flex-col gap-1.5 flex-1">
        <h3 className="font-semibold text-sm text-gray-900 leading-tight group-hover:text-amber-800 transition-colors line-clamp-1">
          {product.name}
        </h3>

        <div className="text-xs text-gray-400 line-clamp-1">{product.fiber}</div>

        {/* Price */}
        <div className="flex items-center gap-1.5 mt-auto pt-1">
          {isOnClearance ? (
            <>
              <span className="text-xs text-gray-400 line-through">${product.price.toFixed(2)}</span>
              <span className="text-sm font-bold text-red-700">${product.clearance_price.toFixed(2)}<span className="font-normal text-xs">/{product.unit}</span></span>
            </>
          ) : (
            <span className="text-sm font-semibold text-gray-800">
              ${product.price.toFixed(2)}<span className="text-xs font-normal text-gray-500">/{product.unit}</span>
            </span>
          )}
          {product.width_inches && (
            <span className="text-xs text-gray-400 ml-auto">{product.width_inches}&quot;</span>
          )}
        </div>

        {/* Swatches — show matched colors in color-search mode, all colors otherwise */}
        <div
          className="flex flex-wrap gap-1 items-center"
          onClick={e => e.stopPropagation()}
        >
          {displayColors.slice(0, 8).map(c => (
            <button
              key={c.name}
              title={c.name}
              onClick={() => setActiveColor(c)}
              className={`rounded-full transition-all ${activeColor?.name === c.name
                ? 'ring-2 ring-offset-1 ring-gray-500 scale-110'
                : 'hover:scale-110'
              }`}
              style={{
                width: 14,
                height: 14,
                backgroundColor: c.hex,
                border: (c.hex === '#ffffff' || c.hex === '#ffffe0') ? '1px solid #ccc' : '1px solid rgba(0,0,0,0.12)',
                padding: 0,
              }}
            />
          ))}
          {displayColors.length > 8 && (
            <span className="text-xs text-gray-400">+{displayColors.length - 8}</span>
          )}
        </div>
      </div>
    </div>
  )
}
