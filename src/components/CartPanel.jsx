import { useEffect, useLayoutEffect, useRef } from 'react'
import { useCart } from '../context/CartContext.jsx'
import { gsap, useGSAP } from '../motion/gsap.js'
import { formatPrice } from '../utils/format.js'

export default function CartPanel() {
  const { items, subtotalCents, isOpen, closeCart, triggerRef, setQuantity, removeItem } = useCart()
  const dialogRef = useRef(null)
  const backdropRef = useRef(null)
  const panelRef = useRef(null)
  const closeRef = useRef(null)
  const timelineRef = useRef(null)
  const requestedRef = useRef(isOpen)
  const reducedRef = useRef(false)
  const rowsRef = useRef(new Map())
  const knownRef = useRef(new Set())
  const focusRef = useRef(null)
  const closeCartRef = useRef(closeCart)
  useLayoutEffect(() => {
    requestedRef.current = isOpen
    closeCartRef.current = closeCart
  }, [isOpen, closeCart])

  const { contextSafe } = useGSAP(() => {
    const dialog = dialogRef.current
    const background = backdropRef.current
    const preventScroll = (event) => event.preventDefault()
    background.addEventListener('wheel', preventScroll, { passive: false })
    background.addEventListener('touchmove', preventScroll, { passive: false })
    const media = gsap.matchMedia()
    const finishClose = () => {
      if (!requestedRef.current && dialog.open) {
        dialog.close()
        const trigger = triggerRef.current
        if (trigger?.isConnected && trigger.getClientRects().length) trigger.focus()
      }
    }

    media.add({
      motion: '(prefers-reduced-motion: no-preference)',
      reduced: '(prefers-reduced-motion: reduce)',
    }, (context) => {
      reducedRef.current = context.conditions.reduced
      if (reducedRef.current) {
        timelineRef.current = null
        gsap.killTweensOf([...rowsRef.current.values()])
        gsap.set([background, panelRef.current, ...rowsRef.current.values()], { clearProps: 'opacity,transform' })
        if (!requestedRef.current) finishClose()
      } else {
        const timeline = gsap.timeline({ paused: true, onReverseComplete: finishClose })
        timeline.fromTo(background, { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0)
        timeline.fromTo(panelRef.current, { xPercent: 100 }, { xPercent: 0, duration: 0.35, ease: 'power3.out' }, 0)
        timelineRef.current = timeline
        if (dialog.open && requestedRef.current) timeline.progress(1).pause()
      }
      return () => { timelineRef.current = null }
    })
    return () => {
      media.revert()
      background.removeEventListener('wheel', preventScroll)
      background.removeEventListener('touchmove', preventScroll)
      if (dialog.open) dialog.close()
      closeCartRef.current()
    }
  }, { scope: dialogRef })

  useEffect(() => {
    const dialog = dialogRef.current
    const prepareRows = contextSafe((timeline) => {
      timeline.getChildren().filter((child) => child.data === 'rows').forEach((child) => child.kill())
      const rows = [...rowsRef.current.values()]
      if (rows.length) timeline.fromTo(rows, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.2, stagger: 0.04, data: 'rows' }, 0.12)
    })
    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal()
        closeRef.current?.focus()
        knownRef.current = new Set(items.map((item) => item.id))
        const timeline = timelineRef.current
        if (timeline) {
          timeline.pause(0)
          prepareRows(timeline)
          timeline.play()
        }
      } else if (timelineRef.current?.reversed()) {
        timelineRef.current?.play()
      }
    } else if (dialog.open) {
      const timeline = timelineRef.current
      if (timeline && timeline.progress() > 0) timeline.reverse()
      else {
        dialog.close()
        const trigger = triggerRef.current
        if (trigger?.isConnected && trigger.getClientRects().length) trigger.focus()
      }
    }
  }, [isOpen, items, triggerRef, contextSafe])

  useEffect(() => {
    if (isOpen && dialogRef.current?.open) {
      const added = items.filter((item) => !knownRef.current.has(item.id)).map((item) => rowsRef.current.get(item.id)).filter(Boolean)
      const animateRows = contextSafe((rows) => {
        if (rows.length && !reducedRef.current) {
          gsap.fromTo(rows, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.2, stagger: 0.04, overwrite: true })
        }
      })
      animateRows(added)
      knownRef.current = new Set(items.map((item) => item.id))
    }
    if (focusRef.current !== null) {
      const target = rowsRef.current.get(focusRef.current)
      ;(target?.querySelector('button:not(:disabled)') || closeRef.current)?.focus()
      focusRef.current = null
    }
  }, [items, isOpen, contextSafe])

  const remove = (index) => {
    focusRef.current = items[index + 1]?.id || items[index - 1]?.id || ''
    removeItem(items[index].id)
  }

  return (
    <dialog ref={dialogRef} closedby="any" aria-labelledby="cart-title"
      onCancel={(event) => { event.preventDefault(); closeCart() }}
      onClose={() => { if (requestedRef.current) closeCart() }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden overscroll-contain border-0 bg-transparent p-0 backdrop:bg-transparent [&::backdrop]:overflow-hidden [&::backdrop]:overscroll-contain">
      <div ref={backdropRef} onClick={closeCart} className="absolute inset-0 bg-ink/60" aria-hidden="true" />
      <section ref={panelRef} className="absolute right-0 top-0 flex h-full w-full max-w-[28rem] flex-col overflow-y-auto overscroll-contain bg-paper p-6 text-ink sm:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-line pb-5">
          <h2 id="cart-title" className="text-2xl font-medium">Tu carrito</h2>
          <button ref={closeRef} type="button" onClick={closeCart} className="px-2 py-2 text-sm">Cerrar carrito</button>
        </div>
        {items.length === 0 ? <p className="py-8 text-ink-soft">Tu carrito está vacío.</p> : (
          <ul className="flex-1">
            {items.map((item, index) => (
              <li key={item.id} ref={(node) => { if (node) rowsRef.current.set(item.id, node); else rowsRef.current.delete(item.id) }} className="border-b border-line py-5">
                <h3 className="break-words text-lg font-medium">{item.name}</h3>
                <p className="mt-1 text-sm text-ink-soft">{formatPrice(item.priceCents / 100)} por unidad</p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button type="button" aria-label={`Reducir cantidad de ${item.name}`} disabled={item.quantity <= 1} onClick={() => setQuantity(item.id, item.quantity - 1)} className="h-9 w-9 border border-line-strong disabled:text-ink-mute">−</button>
                  <span className="min-w-6 text-center tabular-nums">{item.quantity}</span>
                  <button type="button" aria-label={`Aumentar cantidad de ${item.name}`} disabled={item.quantity >= item.stock} onClick={() => setQuantity(item.id, item.quantity + 1)} className="h-9 w-9 border border-line-strong disabled:text-ink-mute">+</button>
                  <button type="button" aria-label={`Quitar ${item.name}`} onClick={() => remove(index)} className="ml-auto px-2 py-2 text-sm underline">Quitar</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto flex justify-between gap-4 border-t border-line pt-5 font-medium">
          <span>Subtotal</span><span>{formatPrice(subtotalCents / 100)}</span>
        </div>
      </section>
    </dialog>
  )
}
