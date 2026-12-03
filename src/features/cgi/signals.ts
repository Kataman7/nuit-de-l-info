// Les capteurs du Croupier : ils observent la façon de visiter, jamais le contenu.
// Rien ne quitte le navigateur : seuls des compteurs anonymes sont gardés en mémoire.

import { emptySignals, type Signals } from './croupier'

const INTERACTIVE = 'a, button, input, select, textarea, summary, label, [role="button"], [tabindex]:not([tabindex="-1"])'
const IGNORE = '.cgi-root' // l'interface du Croupier elle-même ne compte pas

const signals: Signals = emptySignals()
const listeners = new Set<() => void>()
let started = false

export const readSignals = (): Signals => ({ ...signals })

export function onSignals(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

let notifyTimer = 0
function bump(name: keyof Signals, amount = 1) {
  signals[name] += amount
  window.clearTimeout(notifyTimer)
  notifyTimer = window.setTimeout(() => listeners.forEach((l) => l()), 400)
}

const isInside = (target: EventTarget | null, selector: string) =>
  target instanceof Element && target.closest(selector) !== null

// Un clic « raté » : à côté d'un élément cliquable, à moins de 24 px.
function nearInteractive(x: number, y: number) {
  const offsets = [-24, -12, 12, 24]
  for (const dx of offsets) {
    for (const dy of [0, ...offsets]) {
      const el = document.elementFromPoint(x + dx, y + dy)
      if (el?.closest(INTERACTIVE) && !el.closest(IGNORE)) return true
    }
  }
  return false
}

export function startSignals() {
  if (started) return
  started = true

  const media = (q: string) => window.matchMedia(q).matches
  if (media('(prefers-reduced-motion: reduce)')) signals.reducedMotion = 1
  if (media('(prefers-contrast: more)') || media('(forced-colors: active)')) signals.moreContrast = 1

  const clicks: { t: number; x: number; y: number }[] = []
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (isInside(e.target, IGNORE) || e.pointerType === '') return
      if (!isInside(e.target, INTERACTIVE) && nearInteractive(e.clientX, e.clientY)) bump('missedClicks')
      const now = performance.now()
      clicks.push({ t: now, x: e.clientX, y: e.clientY })
      while (clicks.length && now - clicks[0].t > 800) clicks.shift()
      const close = clicks.filter((c) => Math.hypot(c.x - e.clientX, c.y - e.clientY) < 30)
      if (close.length >= 3) {
        bump('rageClicks')
        clicks.length = 0
      }
    },
    { passive: true },
  )

  window.addEventListener('keydown', (e) => {
    if (isInside(e.target, IGNORE)) return
    if (e.key === 'Tab') bump('keyboard')
    if ((e.ctrlKey || e.metaKey) && ['+', '=', '-'].includes(e.key)) bump('zoom')
  })
  window.addEventListener('wheel', (e) => e.ctrlKey && bump('zoom', 0.5), { passive: true })
  window.visualViewport?.addEventListener('resize', () => {
    if ((window.visualViewport?.scale ?? 1) > 1.15) bump('zoom', 0.5)
  })

  // Défilement très rapide : plus de 3 écrans par seconde.
  let lastY = window.scrollY
  let lastT = performance.now()
  window.addEventListener(
    'scroll',
    () => {
      const now = performance.now()
      const speed = Math.abs(window.scrollY - lastY) / Math.max(1, now - lastT)
      if (speed * 1000 > window.innerHeight * 3) bump('fastScroll', 0.25)
      lastY = window.scrollY
      lastT = now
    },
    { passive: true },
  )

  // Lecture attentive : la page reste visible 10 s sans défilement ni clic.
  let lastActivity = performance.now()
  const touch = () => (lastActivity = performance.now())
  for (const type of ['scroll', 'pointerdown', 'keydown']) window.addEventListener(type, touch, { passive: true })
  window.setInterval(() => {
    if (document.visibilityState === 'visible' && performance.now() - lastActivity > 10_000) {
      bump('dwell', 0.5)
      lastActivity = performance.now()
    }
  }, 2_000)

  let selectionTimer = 0
  document.addEventListener('selectionchange', () => {
    window.clearTimeout(selectionTimer)
    selectionTimer = window.setTimeout(() => {
      const selection = document.getSelection()
      if (selection && selection.toString().trim().length > 15 && !isInside(selection.anchorNode?.parentElement ?? null, IGNORE)) {
        bump('selections')
      }
    }, 600)
  })
}
