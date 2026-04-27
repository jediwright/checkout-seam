import { useState, useMemo, useRef, useEffect } from 'react'
import { ProductCard } from './ProductCard'
import {
  useCatalogProducts,
  useCatalogCategories,
  useCatalogSearch,
  parseSearchQuery,
} from '../hooks/useYjs'

// Category accent colors — matches the warmth of the original DF palette
const CAT_COLORS = {
  VELBOA:    { bg: '#d4c5b0', text: '#3d2c1a' },
  VELVET:    { bg: '#2d1b3d', text: '#e8d5f5' },
  FUR:       { bg: '#8b5e3c', text: '#fdf0e0' },
  SUEDE:     { bg: '#6b4c3b', text: '#f5ece6' },
  SATIN:     { bg: '#b8a080', text: '#2a1f10' },
  LYCRA:     { bg: '#1a3d5c', text: '#d0e8f5' },
  SPECIALTY: { bg: '#2d3a1a', text: '#e8f0d0' },
  CLEARANCE: { bg: '#8b1a1a', text: '#fde8e8' },
}

function CategoryHeader({ catId, name, productCount }) {
  const accent = CAT_COLORS[catId] ?? { bg: '#3d3530', text: '#f5f0eb' }
  return (
    <div
      className="rounded-lg px-5 py-3 mb-4 flex items-baseline justify-between"
      style={{ backgroundColor: accent.bg, color: accent.text }}
    >
      <h2 className="text-lg font-bold" style={{ fontFamily: 'Georgia, serif' }}>
        {name} Fabric
      </h2>
      <span className="text-sm opacity-70">{productCount} products</span>
    </div>
  )
}

function SearchResultsHeader({ query, colorTerms, textQuery, resultCount }) {
  return (
    <div className="mb-5">
      <h2 className="text-lg font-bold text-gray-800" style={{ fontFamily: 'Georgia, serif' }}>
        Search results for &ldquo;{query}&rdquo;
      </h2>
      <div className="flex flex-wrap gap-2 mt-1.5 items-center">
        {colorTerms.map(ct => (
          <span key={ct} className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-800 text-xs px-2 py-0.5 rounded-full">
            <span className="w-2 h-2 rounded-full inline-block border border-amber-300"
              style={{ backgroundColor: '#c8a84b' }} />
            color: {ct}
          </span>
        ))}
        {textQuery && (
          <span className="bg-stone-100 text-stone-700 text-xs px-2 py-0.5 rounded-full border border-stone-200">
            text: {textQuery}
          </span>
        )}
        <span className="text-xs text-gray-400 ml-auto">
          {resultCount} result{resultCount !== 1 ? 's' : ''}
        </span>
      </div>
      {colorTerms.length > 0 && (
        <p className="text-xs text-gray-400 mt-1.5">
          Showing products that carry {colorTerms.join(' or ')} — click a swatch to preview that color
        </p>
      )}
    </div>
  )
}

export function CatalogView({ onSelectProduct }) {
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState(null)
  const products = useCatalogProducts()
  const categories = useCatalogCategories()
  const searchRef = useRef(null)

  const { results, colorTerms, textQuery, isColorSearch } = useCatalogSearch(query, activeCategory)

  const sortedCategories = useMemo(() => {
    return Object.entries(categories).sort(([, a], [, b]) => a.name.localeCompare(b.name))
  }, [categories])

  // When browsing by category (no query), group results by category
  const groupedByCategory = useMemo(() => {
    if (query || activeCategory) return null
    const groups = []
    for (const [catId, cat] of sortedCategories) {
      const catProducts = results
        .filter(r => cat.products.includes(r.product.code))
      if (catProducts.length > 0) {
        groups.push({ catId, cat, items: catProducts })
      }
    }
    return groups
  }, [query, activeCategory, results, sortedCategories])

  const productCount = Object.keys(products).length
  const inStockCount = useMemo(() =>
    Object.values(products).filter(p =>
      !p.discontinued && p.colors.some(c => c.stock_status === 'in_stock')
    ).length,
    [products]
  )

  function handleClearSearch() {
    setQuery('')
    searchRef.current?.focus()
  }

  return (
    <div className="flex gap-6">
      {/* ── Sidebar ── */}
      <aside className="w-52 shrink-0">
        <div className="bg-white border border-stone-200 rounded-lg p-4 sticky top-[72px]">
          <h3 className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-3">
            Shop by Category
          </h3>
          <nav className="space-y-0.5">
            <button
              onClick={() => { setActiveCategory(null); setQuery('') }}
              className={`w-full text-left text-sm px-2.5 py-2 rounded-md transition-colors flex items-center justify-between ${
                !activeCategory && !query
                  ? 'bg-amber-50 text-amber-900 font-medium border border-amber-100'
                  : 'text-gray-700 hover:bg-stone-50'
              }`}
            >
              <span>All Fabrics</span>
              <span className="text-xs text-gray-400 tabular-nums">{productCount}</span>
            </button>
            {sortedCategories.map(([id, cat]) => {
              const accent = CAT_COLORS[id]
              const isActive = activeCategory === id
              return (
                <button
                  key={id}
                  onClick={() => { setActiveCategory(id); setQuery('') }}
                  className={`w-full text-left text-sm px-2.5 py-2 rounded-md transition-colors flex items-center gap-2 ${
                    isActive
                      ? 'text-white font-medium'
                      : 'text-gray-700 hover:bg-stone-50'
                  }`}
                  style={isActive && accent ? { backgroundColor: accent.bg } : {}}
                >
                  {accent && (
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: accent.bg, opacity: isActive ? 0.4 : 1 }}
                    />
                  )}
                  <span className="flex-1 text-left truncate">{cat.name}</span>
                  <span className={`text-xs tabular-nums shrink-0 ${isActive ? 'opacity-60' : 'text-gray-400'}`}>
                    {cat.products.length}
                  </span>
                </button>
              )
            })}
          </nav>

          {/* Status footer */}
          <div className="mt-5 pt-4 border-t border-stone-100 space-y-2">
            <div className="text-xs text-stone-400 space-y-1">
              <div className="flex justify-between">
                <span>Products</span>
                <span className="tabular-nums">{productCount}</span>
              </div>
              <div className="flex justify-between">
                <span>In stock</span>
                <span className="tabular-nums text-green-600">{inStockCount}</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 pt-1">
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
              <span className="text-xs text-stone-400">Catalog stored locally</span>
            </div>
          </div>
        </div>
      </aside>

      {/* ── Main content ── */}
      <main className="flex-1 min-w-0">
        {/* Search bar */}
        <div className="mb-5 relative">
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
            </svg>
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={e => { setQuery(e.target.value); setActiveCategory(null) }}
              placeholder="Search — try 'black velvet', 'forest green fur', or 'silk'"
              className="w-full pl-9 pr-10 py-2.5 border border-stone-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-amber-200 focus:border-amber-400 placeholder-stone-400 transition"
            />
            {query && (
              <button
                onClick={handleClearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-lg leading-none"
              >×</button>
            )}
          </div>

          {/* Search hint chips shown before any query */}
          {!query && !activeCategory && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {['black velvet', 'faux fur', 'burgundy satin', 'gold sequin', 'forest green', 'spandex'].map(hint => (
                <button
                  key={hint}
                  onClick={() => setQuery(hint)}
                  className="text-xs text-stone-500 bg-white border border-stone-200 px-2.5 py-1 rounded-full hover:bg-stone-50 hover:border-stone-300 transition-colors"
                >
                  {hint}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Search results mode ── */}
        {query && (
          <>
            <SearchResultsHeader
              query={query}
              colorTerms={colorTerms}
              textQuery={textQuery}
              resultCount={results.length}
            />
            {results.length === 0 ? (
              <EmptyState onClear={handleClearSearch} />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {results.map(({ product, matchedColors }) => (
                  <ProductCard
                    key={product.code + (matchedColors?.[0]?.name ?? '')}
                    product={product}
                    matchedColors={isColorSearch ? matchedColors : null}
                    onSelect={onSelectProduct}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* ── Single-category mode ── */}
        {!query && activeCategory && (
          <>
            <CategoryHeader
              catId={activeCategory}
              name={categories[activeCategory]?.name ?? ''}
              productCount={results.length}
            />
            {results.length === 0 ? (
              <EmptyState onClear={() => setActiveCategory(null)} clearLabel="Show all fabrics" />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {results.map(({ product }) => (
                  <ProductCard key={product.code} product={product} onSelect={onSelectProduct} />
                ))}
              </div>
            )}
          </>
        )}

        {/* ── All-fabrics mode: grouped by category ── */}
        {!query && !activeCategory && groupedByCategory && (
          <div className="space-y-10">
            {groupedByCategory.map(({ catId, cat, items }) => (
              <section key={catId}>
                <div className="flex items-center gap-4 mb-4">
                  <CategoryHeader
                    catId={catId}
                    name={cat.name}
                    productCount={items.length}
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {items.map(({ product }) => (
                    <ProductCard key={product.code} product={product} onSelect={onSelectProduct} />
                  ))}
                </div>
                <div className="mt-3">
                  <button
                    onClick={() => setActiveCategory(catId)}
                    className="text-xs text-amber-700 hover:text-amber-600 flex items-center gap-1 transition-colors"
                  >
                    Browse all {cat.name} fabrics →
                  </button>
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

function EmptyState({ onClear, clearLabel = 'Clear search' }) {
  return (
    <div className="text-center py-20 text-gray-400">
      <div className="text-5xl mb-4 opacity-40">🧵</div>
      <div className="text-base font-medium text-gray-500 mb-1">No fabrics found</div>
      <div className="text-sm mb-4">Try a different search term or color.</div>
      <button
        onClick={onClear}
        className="text-sm text-amber-700 hover:text-amber-600 underline-offset-2 underline transition-colors"
      >
        {clearLabel}
      </button>
    </div>
  )
}
