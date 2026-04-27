/**
 * React hooks for Y.js document state.
 * All hooks subscribe to Y.js observe events and re-render on change.
 */

import { useState, useEffect, useCallback, useMemo } from 'react'
import * as Y from 'yjs'
import {
  persistence,
  catalog,
  cart,
  profile,
  cuttingTable,
  getCartItems,
  getCuttingTablePlacements,
  ensureCuttingTable,
  isCatalogSeeded,
  seedCatalog,
  getProfile,
  getOrderHistory,
} from '../store/ydoc'
import { SEED_DATA } from '../data/seed'

// ── Persistence ready hook ────────────────────────────────────────────────────

export function usePersistenceReady() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    persistence.once('synced', () => {
      if (!isCatalogSeeded()) {
        seedCatalog(SEED_DATA)
      }
      setReady(true)
    })
  }, [])

  return ready
}

// ── Catalog hooks ─────────────────────────────────────────────────────────────

export function useCatalogProducts() {
  const [products, setProducts] = useState({})

  const read = useCallback(() => {
    const productsMap = catalog.get('products')
    if (!productsMap) return {}
    const out = {}
    productsMap.forEach((pMap, code) => {
      out[code] = yMapToProduct(code, pMap)
    })
    return out
  }, [])

  useEffect(() => {
    setProducts(read())
    const handler = () => setProducts(read())
    catalog.observe(handler)
    return () => catalog.unobserve(handler)
  }, [read])

  return products
}

export function useCatalogCategories() {
  const [categories, setCategories] = useState({})

  const read = useCallback(() => {
    const categoriesMap = catalog.get('categories')
    if (!categoriesMap) return {}
    const out = {}
    categoriesMap.forEach((catMap, id) => {
      const productIds = catMap.get('products')
      out[id] = {
        name: catMap.get('name'),
        products: productIds ? productIds.toArray() : [],
      }
    })
    return out
  }, [])

  useEffect(() => {
    setCategories(read())
    const handler = () => setCategories(read())
    catalog.observe(handler)
    return () => catalog.unobserve(handler)
  }, [read])

  return categories
}

export function useProduct(productCode) {
  const [product, setProduct] = useState(null)

  const read = useCallback(() => {
    const productsMap = catalog.get('products')
    if (!productsMap || !productCode) return null
    const pMap = productsMap.get(productCode)
    if (!pMap) return null
    return yMapToProduct(productCode, pMap)
  }, [productCode])

  useEffect(() => {
    setProduct(read())
    const handler = () => setProduct(read())
    catalog.observe(handler)
    return () => catalog.unobserve(handler)
  }, [read])

  return product
}

// ── Cart hooks ────────────────────────────────────────────────────────────────

export function useCartItems() {
  const [items, setItems] = useState([])

  useEffect(() => {
    const read = () => setItems(getCartItems())
    read()

    let observedArr = null
    const attachArrayObserver = () => {
      const arr = cart.get('items')
      if (arr === observedArr) return
      if (observedArr) observedArr.unobserve(read)
      observedArr = arr
      if (observedArr) observedArr.observe(read)
    }

    const cartHandler = () => {
      attachArrayObserver()
      read()
    }
    cart.observe(cartHandler)
    attachArrayObserver()

    return () => {
      cart.unobserve(cartHandler)
      if (observedArr) observedArr.unobserve(read)
    }
  }, [])

  return items
}

export function useCartCount() {
  const items = useCartItems()
  return items.reduce((sum, item) => sum + (item.is_swatch ? 1 : item.amount), 0)
}

export function useCartSubtotal() {
  const items = useCartItems()
  return items.reduce((sum, item) => {
    if (item.is_swatch) return sum + 1.00
    return sum + item.price_at_add * item.amount
  }, 0)
}

// ── Color-aware search ────────────────────────────────────────────────────────

// All known color terms — extends the basic list with multi-word colors from seed.js
const COLOR_TERM_SET = new Set([
  'black','white','red','blue','green','yellow','pink','purple',
  'navy','brown','gray','grey','orange','gold','silver','teal',
  'burgundy','ivory','tan','beige','lavender','fuchsia','magenta',
  'turquoise','aqua','mint','lime','coral','wine','copper','indigo',
  'olive','sage','peach','camel','mustard','rust',
])

/**
 * Parse a raw query string into color terms and text terms.
 * Returns { colorTerms: string[], textQuery: string }
 *
 * Handles multi-word color names (e.g. "forest green", "royal blue", "dark brown")
 * by checking two-word sequences before single words.
 */
export function parseSearchQuery(raw) {
  const q = raw.toLowerCase().trim()
  if (!q) return { colorTerms: [], textQuery: '' }

  const MULTI_WORD_COLORS = [
    'forest green','hunter green','pale green','light green',
    'dark brown','blood red','stoplight red','pale yellow','pale orange',
    'deep purple','light purple','dark gray','light gray','dark gold',
    'pale blue','powder blue','light blue','sky blue','royal blue','denim blue',
    'dark burgundy','dark teal','orange gold','light pink','light yellow',
    'dark burgundy','blue gray','blue green','slate blue','slate green',
    'slate pink','slate purple','gunmetal blue','smoky gray',
  ]

  const words = q.split(/\s+/)
  const colorTerms = []
  const usedIndices = new Set()

  // Pass 1: two-word color phrases
  for (let i = 0; i < words.length - 1; i++) {
    const pair = words[i] + ' ' + words[i + 1]
    if (MULTI_WORD_COLORS.includes(pair)) {
      colorTerms.push(pair)
      usedIndices.add(i)
      usedIndices.add(i + 1)
    }
  }

  // Pass 2: single-word colors not already consumed
  for (let i = 0; i < words.length; i++) {
    if (!usedIndices.has(i) && COLOR_TERM_SET.has(words[i])) {
      colorTerms.push(words[i])
      usedIndices.add(i)
    }
  }

  const textQuery = words
    .filter((_, i) => !usedIndices.has(i))
    .join(' ')
    .trim()

  return { colorTerms, textQuery }
}

/**
 * Search result item:
 *   { product, matchedColors: Color[] | null }
 *
 * If colorTerms are present, each result also carries the matched colors
 * so the UI can show color-specific thumbnails (zoomcolor.php behavior).
 */
export function useCatalogSearch(query, categoryFilter = null) {
  const products = useCatalogProducts()
  const categories = useCatalogCategories()

  return useMemo(() => {
    const { colorTerms, textQuery } = parseSearchQuery(query || '')
    const isColorSearch = colorTerms.length > 0
    const hasText = textQuery.length > 0

    let candidates = Object.values(products).filter(p => !p.discontinued)

    // Category filter
    if (categoryFilter) {
      const cat = categories[categoryFilter]
      if (cat) {
        const catSet = new Set(cat.products)
        candidates = candidates.filter(p => catSet.has(p.code))
      }
    }

    // No query at all
    if (!query || (!isColorSearch && !hasText)) {
      return {
        results: candidates.map(p => ({ product: p, matchedColors: null })),
        colorTerms: [],
        textQuery: '',
        isColorSearch: false,
      }
    }

    const filtered = candidates
      .map(product => {
        // Text match
        const textMatch = !hasText || (
          product.name.toLowerCase().includes(textQuery) ||
          product.description.toLowerCase().includes(textQuery) ||
          product.fiber.toLowerCase().includes(textQuery)
        )

        // Color match — find which of this product's colors match the query color terms
        let matchedColors = null
        if (isColorSearch) {
          const matched = product.colors.filter(c =>
            colorTerms.some(ct => c.name.toLowerCase().includes(ct))
          )
          if (matched.length === 0) return null   // product has no matching colors → exclude
          matchedColors = matched
        }

        if (!textMatch) return null

        return { product, matchedColors }
      })
      .filter(Boolean)

    return { results: filtered, colorTerms, textQuery, isColorSearch }
  }, [products, categories, query, categoryFilter])
}

// ── Cutting table hook ────────────────────────────────────────────────────────

export function useCuttingTable() {
  const [placements, setPlacements] = useState([])

  const read = useCallback(() => {
    return getCuttingTablePlacements()
  }, [])

  useEffect(() => {
    setPlacements(read())
    const handler = () => setPlacements(read())
    cuttingTable.observe(handler)
    // Also observe the placements array itself
    const arr = ensureCuttingTable().get('placements')
    if (arr) arr.observe(handler)
    return () => {
      cuttingTable.unobserve(handler)
      const a = cuttingTable.get('placements')
      if (a) a.unobserve(handler)
    }
  }, [read])

  return placements
}

function yMapToProduct(code, pMap) {
  const colorsArr = pMap.get('colors')
  const imagesArr = pMap.get('images')
  return {
    code,
    name: pMap.get('name'),
    description: pMap.get('description'),
    fiber: pMap.get('fiber'),
    price: pMap.get('price'),
    clearance_price: pMap.get('clearance_price'),
    unit: pMap.get('unit'),
    width_inches: pMap.get('width_inches'),
    discontinued: pMap.get('discontinued'),
    colors: colorsArr ? colorsArr.toArray() : [],
    images: imagesArr ? imagesArr.toArray() : [],
  }
}

// ── Profile hooks ─────────────────────────────────────────────────────────────

export function useProfile() {
  const [profileData, setProfileData] = useState(() => getProfile())

  useEffect(() => {
    setProfileData(getProfile())
    const handler = () => setProfileData(getProfile())
    profile.observe(handler)
    return () => profile.unobserve(handler)
  }, [])

  return profileData
}

export function useOrderHistory() {
  const [orders, setOrders] = useState(() => getOrderHistory())

  useEffect(() => {
    const read = () => setOrders(getOrderHistory())
    read()

    // Observe both the profile map (for initial set) and the order_history array
    const profileHandler = () => {
      read()
      // Re-attach array observer if the array was just created
      const arr = profile.get('order_history')
      if (arr) arr.observe(arrayHandler)
    }
    const arrayHandler = () => read()

    profile.observe(profileHandler)
    const arr = profile.get('order_history')
    if (arr) arr.observe(arrayHandler)

    return () => {
      profile.unobserve(profileHandler)
      const a = profile.get('order_history')
      if (a) a.unobserve(arrayHandler)
    }
  }, [])

  return orders
}
