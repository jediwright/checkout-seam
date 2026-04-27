/**
 * Y.js Document — DistinctiveFabric 2.0
 *
 * Single Y.Doc shared across the app. Persisted to IndexedDB via y-indexeddb.
 * All reads and writes go through this document. No server required for Phase 1.
 *
 * Schema follows the spec in session_spec.md:
 *   catalog   — Y.Map (read-only after seed, seeded on first load)
 *   cart      — Y.Map with items Y.Array (read-write, persisted locally)
 *   profile   — Y.Map (read-write, persisted locally)
 *   cutting_table — Y.Map with placements Y.Array (read-write, persisted locally)
 */

import * as Y from 'yjs'
import { IndexeddbPersistence } from 'y-indexeddb'

export const doc = new Y.Doc()

// IndexedDB persistence — survives tab close and device restart
export const persistence = new IndexeddbPersistence('df2-local', doc)

// ── Catalog (read-only after seed) ──────────────────────────────────────────
export const catalog = doc.getMap('catalog')

// ── Cart (read-write) ────────────────────────────────────────────────────────
export const cart = doc.getMap('cart')

// ── User Profile (read-write) ────────────────────────────────────────────────
export const profile = doc.getMap('profile')

// ── Virtual Cutting Table (read-write) ──────────────────────────────────────
export const cuttingTable = doc.getMap('cutting_table')

/**
 * Returns true if the catalog has been seeded.
 * We check for the presence of the 'products' sub-map with at least one entry.
 */
export function isCatalogSeeded() {
  const products = catalog.get('products')
  return products instanceof Y.Map && products.size > 0
}

/**
 * Seed the catalog from static JSON data.
 * Called once on first load; no-op if already seeded.
 *
 * @param {Object} seedData - { categories: {...}, products: {...} }
 */
export function seedCatalog(seedData) {
  if (isCatalogSeeded()) return

  doc.transact(() => {
    // categories: Y.Map of { name, products: string[] }
    const categoriesMap = new Y.Map()
    for (const [catId, catData] of Object.entries(seedData.categories)) {
      const catMap = new Y.Map()
      catMap.set('name', catData.name)
      const productIds = new Y.Array()
      productIds.push(catData.products)
      catMap.set('products', productIds)
      categoriesMap.set(catId, catMap)
    }
    catalog.set('categories', categoriesMap)

    // products: Y.Map of product_code → product object
    const productsMap = new Y.Map()
    for (const [code, product] of Object.entries(seedData.products)) {
      const pMap = new Y.Map()
      pMap.set('name', product.name)
      pMap.set('description', product.description)
      pMap.set('fiber', product.fiber)
      pMap.set('price', product.price)
      pMap.set('clearance_price', product.clearance_price ?? null)
      pMap.set('unit', product.unit)
      pMap.set('width_inches', product.width_inches ?? null)
      pMap.set('discontinued', product.discontinued ?? false)

      const colorsArr = new Y.Array()
      colorsArr.push(product.colors)
      pMap.set('colors', colorsArr)

      const imagesArr = new Y.Array()
      imagesArr.push(product.images ?? [])
      pMap.set('images', imagesArr)

      productsMap.set(code, pMap)
    }
    catalog.set('products', productsMap)
  })
}

// ── Cart helpers ─────────────────────────────────────────────────────────────

function ensureCartItems() {
  if (!cart.has('items')) {
    cart.set('items', new Y.Array())
  }
  return cart.get('items')
}

/**
 * Add an item to the cart. If the same product+color+swatch combo exists,
 * increment its amount instead of adding a duplicate.
 */
export function cartAdd({ product_code, color, hex, amount, is_swatch, price_at_add }) {
  const items = ensureCartItems()
  let found = false
  for (let i = 0; i < items.length; i++) {
    const item = items.get(i)
    if (
      item.product_code === product_code &&
      item.color === color &&
      item.is_swatch === is_swatch
    ) {
      items.delete(i, 1)
      items.insert(i, [{ ...item, amount: item.amount + amount }])
      found = true
      break
    }
  }
  if (!found) {
    items.push([{
      product_code,
      color,
      hex: hex ?? '#888888',
      amount,
      is_swatch: is_swatch ?? false,
      price_at_add,
      added_at: Date.now(),
    }])
  }
}

export function cartRemove(index) {
  const items = ensureCartItems()
  if (index >= 0 && index < items.length) {
    items.delete(index, 1)
  }
}

export function cartUpdateAmount(index, newAmount) {
  const items = ensureCartItems()
  if (index >= 0 && index < items.length) {
    const item = items.get(index)
    items.delete(index, 1)
    items.insert(index, [{ ...item, amount: newAmount }])
  }
}

export function cartClear() {
  const items = ensureCartItems()
  if (items.length > 0) {
    items.delete(0, items.length)
  }
}

export function getCartItems() {
  const items = ensureCartItems()
  return Array.from({ length: items.length }, (_, i) => items.get(i))
}

// ── Cutting table helpers ─────────────────────────────────────────────────────

export function ensureCuttingTable() {
  if (!cuttingTable.has('placements')) {
    cuttingTable.set('canvas_width', 900)
    cuttingTable.set('canvas_height', 600)
    cuttingTable.set('placements', new Y.Array())
  }
  return cuttingTable
}

/**
 * Returns placements as a plain JS array.
 * Each placement: { id, product_code, color, hex, x, y, width, height, label }
 */
export function getCuttingTablePlacements() {
  const ct = ensureCuttingTable()
  const arr = ct.get('placements')
  return Array.from({ length: arr.length }, (_, i) => arr.get(i))
}

/**
 * Sync the cutting table to match current cart items.
 * - Adds placements for new cart items not yet on the table.
 * - Removes placements whose product_code+color no longer exists in the cart.
 * - Preserves existing placement positions.
 * Called whenever the cart changes and the cutting table is open.
 */
export function syncCuttingTableToCart(cartItems) {
  const ct = ensureCuttingTable()
  const arr = ct.get('placements')
  const existing = Array.from({ length: arr.length }, (_, i) => arr.get(i))

  // Keys present in cart
  const cartKeys = new Set(
    cartItems.map(item => `${item.product_code}::${item.color}`)
  )
  // Keys present in placements
  const placementKeys = new Set(existing.map(p => `${p.product_code}::${p.color}`))

  doc.transact(() => {
    // Remove placements for items no longer in cart (iterate in reverse)
    for (let i = existing.length - 1; i >= 0; i--) {
      const key = `${existing[i].product_code}::${existing[i].color}`
      if (!cartKeys.has(key)) {
        arr.delete(i, 1)
      }
    }

    // Add placements for new cart items
    const TILE = 160   // default tile size
    const GAP  = 20
    const COLS = 4
    let idx = arr.length  // how many placements exist after removals

    for (const item of cartItems) {
      if (item.is_swatch) continue  // swatches are tiny — don't put them on the canvas
      const key = `${item.product_code}::${item.color}`
      if (!placementKeys.has(key)) {
        const col = idx % COLS
        const row = Math.floor(idx / COLS)
        arr.push([{
          id: `${item.product_code}_${item.color}_${Date.now()}`,
          product_code: item.product_code,
          color: item.color,
          hex: item.hex ?? '#888888',
          x: GAP + col * (TILE + GAP),
          y: GAP + row * (TILE + GAP),
          width: TILE,
          height: TILE,
          label: item.label ?? `${item.product_code} / ${item.color}`,
        }])
        idx++
      }
    }
  })
}

/**
 * Update the x,y position of a placement by its index.
 * This is called on every drag move — must be cheap.
 */
export function updatePlacementPosition(index, x, y) {
  const arr = ensureCuttingTable().get('placements')
  if (index < 0 || index >= arr.length) return
  const existing = arr.get(index)
  arr.delete(index, 1)
  arr.insert(index, [{ ...existing, x, y }])
}

/**
 * Update placement size (for future resize handle).
 */
export function updatePlacementSize(index, width, height) {
  const arr = ensureCuttingTable().get('placements')
  if (index < 0 || index >= arr.length) return
  const existing = arr.get(index)
  arr.delete(index, 1)
  arr.insert(index, [{ ...existing, width, height }])
}

/**
 * Bring a placement to front (move to end of array = highest z-index).
 */
export function bringToFront(index) {
  const arr = ensureCuttingTable().get('placements')
  if (index < 0 || index >= arr.length) return
  const item = arr.get(index)
  arr.delete(index, 1)
  arr.push([item])
}

/**
 * Clear all placements from the cutting table.
 */
export function clearCuttingTable() {
  const arr = ensureCuttingTable().get('placements')
  if (arr.length > 0) arr.delete(0, arr.length)
}

// ── Profile helpers ──────────────────────────────────────────────────────────

export function getProfile() {
  return {
    email:       profile.get('email')       ?? '',
    name:        profile.get('name')        ?? '',
    street:      profile.get('street')      ?? '',
    city:        profile.get('city')        ?? '',
    state:       profile.get('state')       ?? '',
    zip:         profile.get('zip')         ?? '',
    country:     profile.get('country')     ?? 'US',
    residential: profile.get('residential') ?? true,
  }
}

export function saveProfile(fields) {
  doc.transact(() => {
    for (const [k, v] of Object.entries(fields)) {
      profile.set(k, v)
    }
  })
}

export function appendOrderHistory(orderRecord) {
  if (!profile.has('order_history')) {
    profile.set('order_history', new Y.Array())
  }
  profile.get('order_history').push([orderRecord])
}

export function getOrderHistory() {
  if (!profile.has('order_history')) return []
  const arr = profile.get('order_history')
  return Array.from({ length: arr.length }, (_, i) => arr.get(i))
}
