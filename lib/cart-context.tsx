"use client"

import dynamic from "next/dynamic"
import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from "react"

export interface CartItem {
  productId: number
  name: string
  price: number
  qty: number
}

interface CartContextType {
  cart: CartItem[]
  totalItems: number
  openCart: (trigger?: HTMLElement | null) => void
  addToCart: (item: Omit<CartItem, "qty"> & { qty?: number }) => void
  updateQty: (productId: number, delta: number) => void
  removeFromCart: (productId: number) => void
  setCart: (items: CartItem[]) => void
  clearCart: () => void
}

const STORAGE_KEY = "badmintonhub_cart"

const CartContext = createContext<CartContextType | null>(null)
const CartSheet = dynamic(() => import("@/components/cart-sheet"), { ssr: false })

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCartState] = useState<CartItem[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [cartOpen, setCartOpen] = useState<boolean | null>(null)
  const cartTrigger = useRef<HTMLElement | null>(null)

  const openCart = useCallback((trigger?: HTMLElement | null) => {
    cartTrigger.current = trigger ?? null
    setCartOpen(true)
  }, [])

  const restoreCartFocus = useCallback((event: Event) => {
    const trigger = cartTrigger.current
    if (!trigger?.isConnected) return
    event.preventDefault()
    trigger.focus()
  }, [])

  // Load cart from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const items = JSON.parse(stored) as CartItem[]
        if (Array.isArray(items)) setCartState(items)
      }
    } catch {}
    setHydrated(true)
  }, [])

  // Persist cart to localStorage on change (after hydration)
  useEffect(() => {
    if (!hydrated) return
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
  }, [cart, hydrated])

  // Listen for storage changes from other tabs / product detail page
  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const items = JSON.parse(e.newValue) as CartItem[]
          if (Array.isArray(items)) setCartState(items)
        } catch {}
      }
    }
    window.addEventListener("storage", handler)
    return () => window.removeEventListener("storage", handler)
  }, [])

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0)

  const addToCart = useCallback((item: Omit<CartItem, "qty"> & { qty?: number }) => {
    const addQty = item.qty ?? 1
    setCartState(prev => {
      const existing = prev.find(i => i.productId === item.productId)
      if (existing) {
        return prev.map(i =>
          i.productId === item.productId ? { ...i, qty: i.qty + addQty } : i
        )
      }
      return [...prev, { productId: item.productId, name: item.name, price: item.price, qty: addQty }]
    })
  }, [])

  const updateQty = useCallback((productId: number, delta: number) => {
    setCartState(prev =>
      prev.map(i => i.productId === productId ? { ...i, qty: Math.max(1, i.qty + delta) } : i)
    )
  }, [])

  const removeFromCart = useCallback((productId: number) => {
    setCartState(prev => prev.filter(i => i.productId !== productId))
  }, [])

  const setCart = useCallback((items: CartItem[]) => {
    setCartState(items)
  }, [])

  const clearCart = useCallback(() => {
    setCartState([])
  }, [])

  return (
    <CartContext.Provider value={{ cart, totalItems, openCart, addToCart, updateQty, removeFromCart, setCart, clearCart }}>
      {children}
      {cartOpen !== null && (
        <CartSheet
          cart={cart}
          open={cartOpen}
          onOpenChange={setCartOpen}
          onUpdateQty={updateQty}
          onRemove={removeFromCart}
          onCloseAutoFocus={restoreCartFocus}
        />
      )}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error("useCart must be used within a CartProvider")
  return ctx
}
