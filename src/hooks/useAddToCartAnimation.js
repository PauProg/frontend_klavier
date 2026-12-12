import { useCallback, useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { gsap, useGSAP } from '../motion/gsap.js'

export function useAddToCartAnimation(cartIconRef, triggerRef, settle) {
  const { pathname } = useLocation()
  const stateRef = useRef(null)
  const animate = useCallback((id, visual) => {
    if (stateRef.current) stateRef.current.animate(id, visual)
    else settle(id)
  }, [settle])
  const cancelAll = useCallback(() => stateRef.current?.cancel(), [])

  useGSAP((context, contextSafe) => {
    const layer = document.createElement('div')
    layer.setAttribute('aria-hidden', 'true')
    Object.assign(layer.style, {
      position: 'fixed', inset: '0', overflow: 'hidden',
      pointerEvents: 'none', zIndex: '50',
    })
    document.body.appendChild(layer)
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const hover = window.matchMedia('(hover: hover)')
    const backgrounds = new Map()
    const flights = new Map()
    const active = new Set()
    const arrivals = []
    let shake = null
    let shakeIcon = null

    function restore(entry) {
      delete entry.button.dataset.cartContracting
      delete entry.button.dataset.cartRecovering
      gsap.set(entry.background, { clearProps: 'clipPath,opacity' })
    }

    function cancel() {
      for (const entry of backgrounds.values()) {
        entry.tween?.kill()
        restore(entry)
      }
      backgrounds.clear()
      for (const [note, tween] of flights) {
        tween.kill()
        note.remove()
      }
      flights.clear()
      for (const arrival of arrivals) arrival.note.remove()
      arrivals.length = 0
      shake?.kill()
      shake = null
      if (shakeIcon) gsap.set(shakeIcon, { clearProps: 'transform' })
      shakeIcon = null
      for (const id of active) settle(id)
      active.clear()
    }

    function visibleIcon() {
      const icon = cartIconRef.current
      if (!icon?.isConnected || !icon.getClientRects().length) return null
      const rect = icon.getBoundingClientRect()
      return rect.width && rect.height ? { icon, rect } : null
    }

    const positionArrivals = contextSafe(() => {
      if (!arrivals.length) return
      const destination = visibleIcon()
      if (!destination || arrivals.some((arrival) => arrival.icon !== destination.icon)) {
        cancel()
        return
      }
      const x = destination.rect.left + destination.rect.width / 2
      const y = destination.rect.top + destination.rect.height / 2
      for (const arrival of arrivals) gsap.set(arrival.note, { x: x - 6, y: y - 24 })
    })
    gsap.ticker.add(positionArrivals)

    function nextShake() {
      if (shake || !arrivals.length) return
      const arrival = arrivals.shift()
      const destination = visibleIcon()
      if (!destination || destination.icon !== arrival.icon) {
        cancel()
        arrival.note.remove()
        return
      }
      arrival.note.remove()
      if (!active.delete(arrival.id)) {
        nextShake()
        return
      }
      let resolved = false
      flushSync(() => { resolved = settle(arrival.id) })
      if (!resolved) {
        nextShake()
        return
      }
      shakeIcon = arrival.icon
      shake = gsap.timeline({
        onComplete: () => {
          gsap.set(arrival.icon, { clearProps: 'transform' })
          shake = null
          shakeIcon = null
          nextShake()
        },
      }).to(arrival.icon, { rotation: -6, duration: 0.06 })
        .to(arrival.icon, { rotation: 6, duration: 0.06 })
        .to(arrival.icon, { rotation: 0, duration: 0.06 })
    }

    function launch(item) {
      const destination = visibleIcon()
      if (!destination || !item.button.isConnected) {
        cancel()
        return
      }
      const buttonRect = item.button.getBoundingClientRect()
      if (!buttonRect.width || !buttonRect.height) {
        cancel()
        return
      }
      const startX = buttonRect.left + item.localX
      const startY = buttonRect.top + item.localY
      let endX = destination.rect.left + destination.rect.width / 2
      let endY = destination.rect.top + destination.rect.height / 2
      let x = startX
      let y = startY
      let controlX = (startX + endX) / 2
      let controlY = Math.max(12, Math.min(startY, endY) - 80)
      let prev = 0
      const ns = 'http://www.w3.org/2000/svg'
      const note = document.createElementNS(ns, 'svg')
      note.setAttribute('viewBox', '0 0 24 32')
      note.setAttribute('width', '24')
      note.setAttribute('height', '32')
      note.setAttribute('fill', 'var(--color-ink)')
      Object.assign(note.style, { position: 'absolute', left: '0', top: '0', transformOrigin: '6px 24px' })
      const head = document.createElementNS(ns, 'circle')
      head.setAttribute('cx', '6')
      head.setAttribute('cy', '24')
      head.setAttribute('r', '6')
      const stem = document.createElementNS(ns, 'rect')
      stem.setAttribute('x', '10')
      stem.setAttribute('y', '2')
      stem.setAttribute('width', '2')
      stem.setAttribute('height', '22')
      const flag = document.createElementNS(ns, 'path')
      flag.setAttribute('d', 'M12 2 C12 8 22 8 22 15 C19 11 15 12 12 9 Z')
      note.append(head, stem, flag)
      layer.appendChild(note)
      const progress = { value: 0 }
      gsap.set(note, { x: startX - 6, y: startY - 24 })
      const tween = gsap.to(progress, {
        value: 1, duration: 0.9, ease: 'power2.inOut',
        onUpdate: () => {
          const current = visibleIcon()
          if (!current || current.icon !== destination.icon) {
            cancel()
            return
          }
          const t = progress.value
          const newEndX = current.rect.left + current.rect.width / 2
          const newEndY = current.rect.top + current.rect.height / 2
          controlX += (newEndX - endX) / 2
          controlY += (newEndY - endY) / 2
          endX = newEndX
          endY = newEndY
          const q = t >= 1 ? 1 : Math.max(0, Math.min(1, (t - prev) / (1 - prev)))
          const ax = x + (controlX - x) * q
          const ay = y + (controlY - y) * q
          const bx = controlX + (endX - controlX) * q
          const by = controlY + (endY - controlY) * q
          x = ax + (bx - ax) * q
          y = ay + (by - ay) * q
          controlX = bx
          controlY = by
          prev = t
          gsap.set(note, { x: x - 6, y: y - 24 })
        },
        onComplete: () => {
          flights.delete(note)
          arrivals.push({ id: item.id, note, icon: destination.icon })
          nextShake()
        },
      })
      flights.set(note, tween)
    }

    function run(entry) {
      const item = entry.queue.shift()
      if (!item) {
        restore(entry)
        backgrounds.delete(entry.background)
        return
      }
      if (!entry.button.isConnected || !entry.background.isConnected || !visibleIcon()) {
        cancel()
        return
      }
      const radius = { value: item.radius }
      const draw = () => {
        entry.background.style.clipPath = `circle(${radius.value}px at ${item.clipX}px ${item.clipY}px)`
      }
      entry.button.dataset.cartContracting = 'true'
      delete entry.button.dataset.cartRecovering
      gsap.set(entry.background, { opacity: 1 })
      draw()
      entry.tween = gsap.to(radius, {
        value: 6, duration: 0.45, ease: 'power2.inOut', onUpdate: draw,
        onComplete: () => {
          launch(item)
          if (!backgrounds.has(entry.background)) return
          entry.tween = gsap.to(radius, {
            value: item.radius, duration: 0.35, ease: 'power2.inOut', onUpdate: draw,
            onComplete: () => {
              delete entry.button.dataset.cartContracting
              entry.button.dataset.cartRecovering = 'true'
              const keep = !entry.button.disabled &&
                ((hover.matches && entry.button.matches(':hover')) || entry.button.matches(':focus-visible'))
              if (keep) {
                run(entry)
              } else {
                delete entry.button.dataset.cartRecovering
                entry.tween = gsap.to(entry.background, {
                  opacity: 0, duration: 0.12,
                  onComplete: () => run(entry),
                })
              }
            },
          })
        },
      })
    }

    stateRef.current = {
      cancel,
      animate: contextSafe((id, visual) => {
        if (media.matches || !visual?.button?.isConnected || !visual.background?.isConnected || !visibleIcon()) {
          settle(id)
          return
        }
        try {
          const { button, background, keyboard, clientX, clientY } = visual
          const buttonRect = button.getBoundingClientRect()
          const rect = background.getBoundingClientRect()
          if (!buttonRect.width || !buttonRect.height || !rect.width || !rect.height) {
            settle(id)
            return
          }
          const localX = keyboard ? buttonRect.width / 2 : Math.max(0, Math.min(buttonRect.width, clientX - buttonRect.left))
          const localY = keyboard ? buttonRect.height / 2 : Math.max(0, Math.min(buttonRect.height, clientY - buttonRect.top))
          const origin = { x: buttonRect.left + localX, y: buttonRect.top + localY }
          const clipX = origin.x - rect.left
          const clipY = origin.y - rect.top
          const radius = Math.max(...[0, rect.width].flatMap((x) =>
            [0, rect.height].map((y) => Math.hypot(x - clipX, y - clipY))))
          const item = { id, button, localX, localY, clipX, clipY, radius }
          active.add(id)
          let entry = backgrounds.get(background)
          if (!entry) {
            entry = { button, background, queue: [], tween: null }
            backgrounds.set(background, entry)
            entry.queue.push(item)
            run(entry)
          } else {
            entry.queue.push(item)
          }
        } catch {
          cancel()
          settle(id)
        }
      }),
    }

    function onMediaChange() {
      if (media.matches) cancel()
    }
    window.addEventListener('resize', cancel)
    media.addEventListener('change', onMediaChange)
    return () => {
      stateRef.current = null
      cancel()
      gsap.ticker.remove(positionArrivals)
      window.removeEventListener('resize', cancel)
      media.removeEventListener('change', onMediaChange)
      layer.remove()
    }
  }, { scope: triggerRef })

  useEffect(() => {
    cancelAll()
  }, [pathname, cancelAll])

  return { animate, cancelAll }
}
