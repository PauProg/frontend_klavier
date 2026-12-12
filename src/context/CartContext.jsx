import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from 'react'
import { useAddToCartAnimation } from '../hooks/useAddToCartAnimation.js'

const CartContext = createContext(null)

function cartReducer(items, action) {
  if (action.type === 'add') {
    const product = action.product
    const identity = product._id || product.id
    const price = Number(product.price)
    const rawStock = Number(product.currentStock)
    const stock = Number.isFinite(rawStock) ? Math.max(0, Math.floor(rawStock)) : 0
    if (!identity || !Number.isFinite(price) || price < 0 || !stock) return items
    const id = String(identity)
    const existing = items.find((item) => item.id === id)
    if (existing) {
      if (existing.quantity >= existing.stock || existing.quantity >= stock) return items
      return items.map((item) => item.id === id ? { ...item, quantity: item.quantity + 1 } : item)
    }
    return [...items, { id, name: product.name || 'Piano', priceCents: Math.round(price * 100), stock, quantity: 1 }]
  }
  if (action.type === 'quantity') {
    return items.map((item) => item.id === action.id && Number.isInteger(action.quantity) && action.quantity >= 1 && action.quantity <= item.stock
      ? { ...item, quantity: action.quantity } : item)
  }
  if (action.type === 'remove') return items.filter((item) => item.id !== action.id)
  return items
}

export function CartProvider({ children }) {
  const [items, setItems] = useState([])
  const itemsRef = useRef(items)
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef(null)
  const cartIconRef = useRef(null)
  const pendingRef = useRef(new Set())
  const nextIdRef = useRef(0)
  const mountedRef = useRef(false)
  const [pendingCount, setPendingCount] = useState(0)
  useLayoutEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])
  const settle = useCallback((id) => {
    if (!pendingRef.current.delete(id)) return false
    if (mountedRef.current) setPendingCount(pendingRef.current.size)
    return true
  }, [])
  const { animate, cancelAll } = useAddToCartAnimation(cartIconRef, triggerRef, settle)
  const count = items.reduce((total, item) => total + item.quantity, 0)
  const displayCount = count - pendingCount
  const subtotalCents = items.reduce((total, item) => total + item.priceCents * item.quantity, 0)

  function applyAction(action) {
    const previous = itemsRef.current
    const next = cartReducer(previous, action)
    itemsRef.current = next
    setItems(next)
    return next !== previous
  }

  function reconcile() {
    cancelAll()
    for (const id of pendingRef.current) settle(id)
  }

  function addItem(product, visual) {
    const previous = itemsRef.current
    const next = cartReducer(previous, { type: 'add', product })
    if (next === previous) return false
    const id = ++nextIdRef.current
    pendingRef.current.add(id)
    itemsRef.current = next
    setItems(next)
    setPendingCount(pendingRef.current.size)
    animate(id, visual)
    return true
  }

  return (
    <CartContext.Provider value={{
      items, count, displayCount, subtotalCents, isOpen, triggerRef, cartIconRef,
      addItem,
      setQuantity: (id, quantity) => { reconcile(); return applyAction({ type: 'quantity', id, quantity }) },
      removeItem: (id) => { reconcile(); return applyAction({ type: 'remove', id }) },
      openCart: () => { reconcile(); setIsOpen(true) },
      closeCart: () => setIsOpen(false),
    }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  return useContext(CartContext)
}
