/**
 * VirtualCuttingTable — port of virtualtable.php
 *
 * Original: PHP rendered a table layout with wz_dragdrop.js (a 2004-era
 * drag library). Each cart item appeared as a color swatch image that could
 * be dragged around a black canvas to compare fabrics side by side.
 *
 * This port:
 * - Black canvas built from a positioned div container
 * - Each placement is an absolutely-positioned tile showing the fabric color
 * - Drag-and-drop via pointer events (no library — the spec says pointer events are fine)
 * - Positions written to Y.js on every drag end → IndexedDB persistence is automatic
 * - syncCuttingTableToCart() called on mount and when cart changes
 *   so the table always reflects the current cart
 *
 * The demo moment from the spec:
 *   Add four fabrics → open table → arrange → close browser → reopen → still arranged.
 *   Kill network → rearrange → reconnect → arrangement synced.
 */

import { useEffect, useRef, useCallback, useState } from 'react'
import { useCartItems, useCuttingTable } from '../hooks/useYjs'
import {
  syncCuttingTableToCart,
  updatePlacementPosition,
  bringToFront,
  clearCuttingTable,
} from '../store/ydoc'

// ── Constants ─────────────────────────────────────────────────────────────────

const CANVAS_W = 900
const CANVAS_H = 580
const MIN_TILE = 80
const SNAP_GRID = 10  // snap-to-grid in pixels (0 to disable)

function snapTo(v, grid) {
  if (!grid) return v
  return Math.round(v / grid) * grid
}

// ── Placement tile ────────────────────────────────────────────────────────────

function PlacementTile({ placement, index, isActive, onPointerDown }) {
  const { x, y, width, height, color, hex, label, product_code } = placement

  // Luminance check for text color
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  const textColor = luminance > 0.55 ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.85)'

  return (
    <div
      onPointerDown={(e) => onPointerDown(e, index)}
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width,
        height,
        backgroundColor: hex,
        cursor: 'grab',
        userSelect: 'none',
        touchAction: 'none',
        boxShadow: isActive
          ? '0 0 0 2px #f59e0b, 0 8px 24px rgba(0,0,0,0.6)'
          : '0 2px 8px rgba(0,0,0,0.4)',
        zIndex: isActive ? 100 : 1,
        borderRadius: 4,
        transition: isActive ? 'none' : 'box-shadow 0.15s ease',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-end',
        padding: 6,
        overflow: 'hidden',
      }}
    >
      {/* Noise texture overlay */}
      <div style={{
        position: 'absolute', inset: 0, opacity: 0.05,
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
      }} />
      {/* Label */}
      <div style={{
        position: 'relative',
        backgroundColor: 'rgba(0,0,0,0.45)',
        backdropFilter: 'blur(4px)',
        color: 'white',
        fontSize: 10,
        lineHeight: 1.3,
        padding: '2px 6px',
        borderRadius: 3,
        textAlign: 'center',
        maxWidth: '100%',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
      }}>
        {color}
      </div>
      <div style={{
        position: 'relative',
        color: textColor,
        fontSize: 9,
        opacity: 0.6,
        textAlign: 'center',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        width: '100%',
        pointerEvents: 'none',
      }}>
        {product_code}
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

export function VirtualCuttingTable({ onBack }) {
  const cartItems = useCartItems()
  const placements = useCuttingTable()
  const canvasRef = useRef(null)

  // Active drag state — kept in a ref to avoid re-renders during drag
  const drag = useRef(null)
  const [activeIndex, setActiveIndex] = useState(null)

  // ── Sync to cart on mount and cart changes ──
  useEffect(() => {
    // Build enriched cart items with hex color for the placement
    // We pass a label and hex through so the placement tile knows the color
    const enriched = cartItems
      .filter(item => !item.is_swatch)
      .map(item => ({
        ...item,
        label: `${item.product_code} / ${item.color}`,
        // hex is stored on cart items added via cartAdd —
        // if missing, fall back to a neutral
        hex: item.hex ?? '#888888',
      }))
    syncCuttingTableToCart(enriched)
  }, [cartItems])

  // ── Pointer event drag handlers ──
  const handlePointerDown = useCallback((e, index) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    e.stopPropagation()

    const canvas = canvasRef.current
    const canvasRect = canvas.getBoundingClientRect()
    const placement = placements[index]

    drag.current = {
      index,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: placement.x,
      origY: placement.y,
      canvasLeft: canvasRect.left,
      canvasTop: canvasRect.top,
    }
    setActiveIndex(index)
    bringToFront(index)
    // After bringToFront the item is now at the last index
    drag.current.index = placements.length - 1
  }, [placements])

  const handlePointerMove = useCallback((e) => {
    if (!drag.current) return
    const d = drag.current

    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY

    const newX = snapTo(
      Math.max(0, Math.min(CANVAS_W - (placements[d.index]?.width ?? 160), d.origX + dx)),
      SNAP_GRID
    )
    const newY = snapTo(
      Math.max(0, Math.min(CANVAS_H - (placements[d.index]?.height ?? 160), d.origY + dy)),
      SNAP_GRID
    )

    // Update Y.js — this writes to IndexedDB automatically
    updatePlacementPosition(d.index, newX, newY)
  }, [placements])

  const handlePointerUp = useCallback(() => {
    drag.current = null
    setActiveIndex(null)
  }, [])

  // ── Non-fabric cart items (swatches only) ──
  const fabricItems = cartItems.filter(i => !i.is_swatch)
  const swatchItems = cartItems.filter(i => i.is_swatch)

  // ── Empty state ──
  if (fabricItems.length === 0) {
    return (
      <div className="max-w-4xl mx-auto">
        <TableHeader onBack={onBack} onClear={null} placementCount={0} />
        <div className="bg-gray-950 rounded-xl border border-gray-800 flex items-center justify-center"
          style={{ height: 400 }}>
          <div className="text-center text-gray-500 space-y-3">
            <div className="text-5xl opacity-30">✂️</div>
            <div className="text-base font-medium text-gray-400">No fabrics on the table</div>
            <div className="text-sm">Add fabrics to your cart, then come back to arrange them.</div>
            <button
              onClick={onBack}
              className="mt-2 px-5 py-2 bg-amber-700 hover:bg-amber-600 text-white text-sm rounded-lg transition-colors"
            >
              Back to Cart
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto">
      <TableHeader
        onBack={onBack}
        onClear={clearCuttingTable}
        placementCount={placements.length}
      />

      {/* Instructions */}
      <div className="flex items-center gap-4 mb-3 text-xs text-gray-500">
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 bg-amber-400 rounded-full" />
          Drag tiles to arrange
        </span>
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
          Positions saved automatically
        </span>
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
          Works offline — layout persists in IndexedDB
        </span>
        {SNAP_GRID > 0 && (
          <span className="text-gray-400">Snap: {SNAP_GRID}px grid</span>
        )}
      </div>

      {/* Canvas */}
      <div
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        style={{
          position: 'relative',
          width: CANVAS_W,
          height: CANVAS_H,
          backgroundColor: '#0a0a0a',
          borderRadius: 12,
          border: '1px solid #1f1f1f',
          overflow: 'hidden',
          cursor: 'default',
          // Subtle grid lines
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)
          `,
          backgroundSize: `${SNAP_GRID * 4}px ${SNAP_GRID * 4}px`,
        }}
      >
        {placements.map((placement, i) => (
          <PlacementTile
            key={placement.id ?? `${placement.product_code}_${placement.color}`}
            placement={placement}
            index={i}
            isActive={activeIndex === i}
            onPointerDown={handlePointerDown}
          />
        ))}

        {/* Canvas label */}
        <div style={{
          position: 'absolute', bottom: 10, right: 14,
          fontSize: 10, color: 'rgba(255,255,255,0.15)',
          fontFamily: 'monospace', pointerEvents: 'none', userSelect: 'none',
        }}>
          Virtual Cutting Table · {placements.length} fabric{placements.length !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Swatch items (not shown on canvas) */}
      {swatchItems.length > 0 && (
        <p className="mt-2 text-xs text-gray-400">
          {swatchItems.length} swatch sample{swatchItems.length !== 1 ? 's' : ''} not shown on canvas — swatches are order samples, not yardage.
        </p>
      )}

      {/* Fabric legend */}
      <div className="mt-4 bg-white border border-stone-200 rounded-lg p-4">
        <div className="text-xs font-semibold text-stone-400 uppercase tracking-widest mb-3">
          Fabrics on Table
        </div>
        <div className="flex flex-wrap gap-3">
          {placements.map((p, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <div
                className="w-6 h-6 rounded border border-stone-200 shrink-0"
                style={{ backgroundColor: p.hex }}
              />
              <div>
                <div className="font-medium text-gray-800 text-xs">{p.product_code}</div>
                <div className="text-gray-500 text-xs">{p.color}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Y.js persistence note */}
      <div className="mt-4 bg-stone-50 border border-stone-200 rounded-lg p-4 text-xs text-stone-500 leading-relaxed">
        <span className="font-semibold text-stone-600">Local-first note:</span>{' '}
        Tile positions are stored in a Y.js Map backed by IndexedDB. Close this tab entirely and reopen —
        your arrangement will be exactly where you left it. No server involved. The layout is your data,
        on your device.
      </div>
    </div>
  )
}

// ── Table header ──────────────────────────────────────────────────────────────

function TableHeader({ onBack, onClear, placementCount }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div>
        <div className="flex items-center gap-2">
          <button
            onClick={onBack}
            className="text-sm text-amber-800 hover:text-amber-600 transition-colors flex items-center gap-1"
          >
            ← Cart
          </button>
          <span className="text-stone-300">/</span>
          <h2 className="text-xl font-bold text-gray-900" style={{ fontFamily: 'Georgia, serif' }}>
            Virtual Cutting Table
          </h2>
        </div>
        <p className="text-sm text-gray-500 mt-0.5">
          Arrange your fabrics side by side to compare colors and textures
        </p>
      </div>
      {onClear && placementCount > 0 && (
        <button
          onClick={onClear}
          className="text-xs text-gray-400 hover:text-red-500 transition-colors"
        >
          Reset layout
        </button>
      )}
    </div>
  )
}
