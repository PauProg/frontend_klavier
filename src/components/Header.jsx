import { useContext, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ScrollTrigger, useGSAP } from '../motion/gsap.js'
import { AuthContext } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'

const navLinkClass = ({ isActive }) =>
  [
    'px-1 py-2 text-[11px] transition-colors duration-200 sm:px-3 sm:text-[13px]',
    isActive
      ? 'text-ink underline decoration-felt decoration-2 underline-offset-[6px]'
      : 'text-ink-soft hover:text-ink',
  ].join(' ')

const registerLinkClass = ({ isActive }) =>
  [
    'ml-1 bg-ink px-2 py-2 text-[11px] font-medium text-paper transition-colors duration-200 sm:px-4 sm:text-[13px]',
    isActive ? 'bg-felt' : 'hover:bg-felt',
  ].join(' ')

export default function Header() {
  const [scrolled, setScrolled] = useState(false)
  const { status } = useContext(AuthContext)
  const { displayCount, openCart, triggerRef, cartIconRef } = useCart()
  const { pathname } = useLocation()
  const navRef = useRef(null)
  useGSAP(() => {
    let last = false

    const trigger = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        const next = self.scroll() > 8

        if (next !== last) {
          last = next
          setScrolled(next)
        }
      },
    })

    return () => trigger.kill()
  }, [])

  return (
    <header
      data-scrolled={scrolled}
      className="sticky top-0 z-40 h-[var(--header-height)] border-b border-transparent bg-paper/85 backdrop-blur-md transition-colors duration-300 data-[scrolled=true]:border-line"
    >
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-1 px-2 sm:gap-3 sm:px-8 lg:px-12">
        <Link
          to="/"
          aria-label="Klavier, ir al inicio"
          className="flex shrink-0 items-baseline gap-2 py-2"
        >
          <span className="text-[19px] font-medium tracking-[-0.04em] text-ink">Klavier</span>
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.2em] text-ink-mute sm:inline">
            Pianos
          </span>
        </Link>

        <nav ref={navRef} aria-label="Navegación principal" className="flex items-center">
          <NavLink to="/" end className={navLinkClass}>
            Inicio
          </NavLink>
          {status === 'anonymous' ? (
            <>
              <NavLink to="/login" className={navLinkClass}>
                Iniciar sesión
              </NavLink>
              <NavLink to="/register" className={registerLinkClass}>
                Crear cuenta
              </NavLink>
            </>
          ) : (
            <span className="px-2 py-2 text-[11px] text-ink-soft sm:px-3 sm:text-[13px]">
              {status === 'loading' ? 'Comprobando sesión…' : 'Sesión iniciada'}
            </span>
          )}
          {pathname === '/' ? (
            <button ref={triggerRef} type="button" onClick={openCart} aria-haspopup="dialog"
              aria-label={`Abrir carrito, ${displayCount} unidades`} className="flex items-center gap-1 px-1 py-2 text-[11px] text-ink sm:px-3 sm:text-[13px]">
              <span ref={cartIconRef} className="inline-flex" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24" focusable="false" aria-hidden="true">
                  <path d="M21.822 7.431A1 1 0 0 0 21 7H7.333L6.179 4.23A1.994 1.994 0 0 0 4.333 3H2v2h2.333l4.744 11.385A1 1 0 0 0 10 17h8c.417 0 .79-.259.937-.648l3-8a1 1 0 0 0-.115-.921zM17.307 15h-6.64l-2.5-6h11.39l-2.25 6z" />
                  <circle cx="10.5" cy="19.5" r="1.5" />
                  <circle cx="17.5" cy="19.5" r="1.5" />
                </svg>
              </span>
              <span aria-hidden="true" className="inline-block min-w-5 text-center tabular-nums">{displayCount}</span>
            </button>
          ) : null}
          <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{`Carrito: ${displayCount} unidades`}</span>
        </nav>
      </div>
    </header>
  )
}
