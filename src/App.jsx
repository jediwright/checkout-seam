/**
 * App.jsx — DistinctiveFabric 2.0
 * Phase 4: Checkout Seam + Order Management
 *
 * Views: 'catalog' | 'product' | 'cart' | 'table' | 'checkout' | 'confirmation' | 'orders'
 */

import { useState, useEffect } from 'react'
import { Elements } from '@stripe/react-stripe-js'
import './index.css'
import { usePersistenceReady, useCatalogProducts, useCartCount, useOrderHistory } from './hooks/useYjs'
import { stripePromise } from './lib/stripe'
import { CatalogView } from './components/CatalogView'
import { ProductDetail } from './components/ProductDetail'
import { CartView } from './components/CartView'
import { VirtualCuttingTable } from './components/VirtualCuttingTable'
import { CheckoutView } from './components/CheckoutView'
import { OrderConfirmation } from './components/OrderConfirmation'
import { OrdersView } from './components/OrdersView'

function useOnlineStatus() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#faf8f3' }}>
      <div className="text-center space-y-4">
        <div className="text-5xl">🧵</div>
        <div>
          <div className="text-xl font-bold text-gray-800" style={{ fontFamily: 'Georgia, serif' }}>
            DistinctiveFabric 2.0
          </div>
          <div className="text-sm text-gray-400 mt-1">Loading local catalog…</div>
        </div>
        <div className="w-40 h-1 bg-stone-200 rounded-full mx-auto overflow-hidden">
          <div className="h-full bg-amber-700 rounded-full animate-[pulse_1.2s_ease-in-out_infinite] w-2/3" />
        </div>
        <div className="text-xs text-stone-300 font-mono">Y.js · IndexedDB · local-first</div>
      </div>
    </div>
  )
}

export default function App() {
  const ready = usePersistenceReady()
  const products = useCatalogProducts()
  const cartCount = useCartCount()
  const orderHistory = useOrderHistory()
  const online = useOnlineStatus()

  const [view, setView] = useState('catalog')
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [initialColor, setInitialColor] = useState(null)
  const [confirmedOrder, setConfirmedOrder] = useState(null)

  if (!ready) return <LoadingScreen />

  function handleSelectProduct(product, color = null) {
    setSelectedProduct(product)
    setInitialColor(color)
    setView('product')
  }

  function handleBackToCatalog() {
    setView('catalog')
    setSelectedProduct(null)
    setInitialColor(null)
  }

  function handleCheckoutSuccess(orderRecord) {
    setConfirmedOrder(orderRecord)
    setView('confirmation')
  }

  return (
    <Elements stripe={stripePromise}>
      <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#faf8f3' }}>
        {!online && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs text-amber-800">
            <span className="font-medium">⚡ Offline mode</span>
            {' '}— browsing your local catalog · cart state preserved · checkout requires connection
          </div>
        )}

        <header className="bg-white border-b border-stone-200 sticky top-0 z-20">
          <div className="max-w-6xl mx-auto px-4 py-0 flex items-stretch">
            <button
              onClick={handleBackToCatalog}
              className="flex items-center gap-3 py-3 pr-6 border-r border-stone-100 hover:opacity-80 transition-opacity"
            >
              <span className="text-2xl leading-none">🧵</span>
              <div className="text-left">
                <div className="font-bold text-gray-900 text-base leading-none" style={{ fontFamily: 'Georgia, serif' }}>
                  DistinctiveFabric
                </div>
                <div className="text-xs text-stone-400 leading-none mt-0.5">your source for unique fabrics</div>
              </div>
            </button>

            <nav className="flex items-center gap-1 px-4 flex-1">
              <NavButton active={view === 'catalog' || view === 'product'} onClick={handleBackToCatalog}>
                Catalog
              </NavButton>
              {orderHistory.length > 0 && (
                <NavButton active={view === 'orders'} onClick={() => setView('orders')}>
                  My Orders
                  <span className="ml-1.5 text-xs bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-full font-medium">
                    {orderHistory.length}
                  </span>
                </NavButton>
              )}
            </nav>

            <div className="flex items-center gap-3">
              <div className={`hidden sm:flex items-center gap-1.5 text-xs font-mono px-2.5 py-1 rounded-full ${
                online ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${online ? 'bg-green-500' : 'bg-amber-400'}`} />
                {online ? 'online' : 'offline'}
              </div>

              <button
                onClick={() => setView('cart')}
                className={`relative flex items-center gap-2 py-3 px-3 text-sm font-medium transition-colors border-b-2 ${
                  view === 'cart' || view === 'checkout'
                    ? 'text-amber-800 border-amber-600'
                    : 'text-gray-600 border-transparent hover:text-amber-700 hover:border-amber-200'
                }`}
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z" />
                </svg>
                <span className="hidden sm:inline">Cart</span>
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 right-0.5 min-w-[18px] h-[18px] bg-red-600 text-white text-[10px] rounded-full flex items-center justify-center font-bold px-1">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
          {view === 'catalog' && (
            <CatalogView onSelectProduct={handleSelectProduct} />
          )}
          {view === 'product' && selectedProduct && (
            <ProductDetail
              product={selectedProduct}
              initialColor={initialColor}
              onBack={handleBackToCatalog}
            />
          )}
          {view === 'cart' && (
            <CartView
              products={products}
              onContinueShopping={handleBackToCatalog}
              onOpenCuttingTable={() => setView('table')}
              onCheckout={() => setView('checkout')}
            />
          )}
          {view === 'table' && (
            <VirtualCuttingTable onBack={() => setView('cart')} />
          )}
          {view === 'checkout' && (
            <CheckoutView
              products={products}
              onBack={() => setView('cart')}
              onSuccess={handleCheckoutSuccess}
            />
          )}
          {view === 'confirmation' && confirmedOrder && (
            <OrderConfirmation
              order={confirmedOrder}
              products={products}
              onViewOrders={() => setView('orders')}
              onContinueShopping={handleBackToCatalog}
            />
          )}
          {view === 'orders' && (
            <OrdersView
              products={products}
              onContinueShopping={handleBackToCatalog}
            />
          )}
        </main>

        <footer className="border-t border-stone-200 bg-white mt-auto">
          <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-400">
            <div style={{ fontFamily: 'Georgia, serif' }}>
              DistinctiveFabric 2.0 — Local-First Prototype
            </div>
            <div className="flex items-center gap-3">
              <span>Phase 4 · Checkout Seam</span>
              <span className="text-stone-300">·</span>
              <span className="font-mono">Y.js + IndexedDB</span>
              <span className="text-stone-300">·</span>
              <span>Server required only for payment</span>
            </div>
          </div>
        </footer>
      </div>
    </Elements>
  )
}

function NavButton({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`py-3 px-3 text-sm font-medium border-b-2 transition-colors flex items-center ${
        active
          ? 'text-amber-800 border-amber-600'
          : 'text-gray-600 border-transparent hover:text-amber-700 hover:border-amber-200'
      }`}
    >
      {children}
    </button>
  )
}
