import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, domAnimation, LazyMotion, m, MotionConfig } from 'motion/react'
import { CARDS, FAMILIES, cardById, type CardId } from './cards'
import { probabilities, scoreCards, shouldNudge } from './croupier'
import { CONTRAINTES, DUREE, type Contrainte } from './empathie'
import { audioguideAvailable } from './effects'
import { onSignals, readSignals, startSignals } from './signals'
import { play, setMuted } from './sound'
import { useMaison } from './store'
import { useQuality } from '../../lib/quality'
import './cgi.css'

// La scène 3D (three + R3F, déjà utilisés par le musée) n'est chargée qu'à l'ouverture de la salle.
const Salle3D = lazy(() => import('./Salle3D'))

// « La Maison s'adapte toujours » — défi CGI, Nuit de l'Info 2026.
// Obscura, l'IA qui a projeté le visiteur en 2046, tient ici la table : elle lui distribue
// des cartes d'accessibilité adaptées à sa façon de visiter le musée.

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']
const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"]), summary, input, [href], [tabindex="0"]'

// Numéro d'inventaire de chaque carte, comme les pièces du musée.
const numero = (id: CardId) => `N° ${String(CARDS.findIndex((c) => c.id === id) + 1).padStart(2, '0')}`

// Les cartes suivent le pointeur comme un hologramme (désactivé si l'on réduit les animations).
const tilt = (e: ReactPointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--mx', ((e.clientX - r.left) / r.width).toFixed(3))
  e.currentTarget.style.setProperty('--my', ((e.clientY - r.top) / r.height).toFixed(3))
}
const untilt = (e: ReactPointerEvent<HTMLElement>) => {
  e.currentTarget.style.removeProperty('--mx')
  e.currentTarget.style.removeProperty('--my')
}

export default function MaisonCasino() {
  const [open, setOpen] = useState(false)
  const [nudge, setNudge] = useState<CardId | null>(null)
  const [sound, setSound] = useState(true)
  const [empathie, setEmpathie] = useState<{ c: Contrainte; left: number } | 'spinning' | null>(null)
  const [question, setQuestion] = useState<Contrainte | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const nudged = useRef<Set<CardId>>(new Set())

  const { jetons, hand, revealed, active, message, combo, prefs } = useMaison()
  const tier = useQuality((s) => s.tier)
  const paused = useQuality((s) => s.paused)
  const { deal, reveal, keep, fold, drop, addJetons, say, reset } = useMaison.getState()

  // Capteurs + suggestion spontanée d'Obscura quand une carte devient vraiment pertinente.
  useEffect(() => {
    startSignals()
    return onSignals(() => {
      const { prefs, active } = useMaison.getState()
      const id = shouldNudge(readSignals(), prefs, active)
      if (id && !nudged.current.has(id)) {
        nudged.current.add(id)
        setNudge(id)
      }
    })
  }, [])

  useEffect(() => setMuted(!sound), [sound])

  useEffect(() => {
    if (open) titleRef.current?.focus()
  }, [open])

  // Échap ferme la table ; le code Konami déclenche le jackpot 2046.
  useEffect(() => {
    let k = 0
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        setOpen(false)
        triggerRef.current?.focus()
      }
      k = e.key === KONAMI[k] ? k + 1 : e.key === KONAMI[0] ? 1 : 0
      if (k === KONAMI.length) {
        k = 0
        document.documentElement.classList.add('cgi-jackpot')
        window.setTimeout(() => document.documentElement.classList.remove('cgi-jackpot'), 2600)
        addJetons(77, 'Jackpot 2046 ! Vous connaissez les codes de la Maison : 77 jetons pour vous.')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, addJetons])

  // Roulette de l'empathie : tirage, puis compte à rebours.
  useEffect(() => {
    if (!empathie || empathie === 'spinning') return
    const root = document.getElementById('root')
    if (root && empathie.c.filter) root.style.filter = empathie.c.filter
    if (empathie.left <= 0) {
      if (root) root.style.filter = ''
      setEmpathie(null)
      setQuestion(empathie.c)
      setOpen(true)
      return
    }
    const t = window.setTimeout(() => setEmpathie({ ...empathie, left: empathie.left - 1 }), 1000)
    return () => window.clearTimeout(t)
  }, [empathie])

  const spinEmpathie = () => {
    play('spin')
    setQuestion(null)
    setEmpathie('spinning')
    say('Les jeux sont faits, rien ne va plus… La roulette choisit le visiteur dont vous allez prendre la place.')
    window.setTimeout(() => {
      const c = CONTRAINTES[Math.floor(Math.random() * CONTRAINTES.length)]
      setOpen(false)
      setEmpathie({ c, left: DUREE })
    }, 2200)
  }

  const stopEmpathie = () => {
    if (empathie && empathie !== 'spinning') setEmpathie({ ...empathie, left: 0 })
  }

  const answer = (c: Contrainte, id: CardId) => {
    setQuestion(null)
    if (c.answers.includes(id)) {
      addJetons(15, `Bien vu : « ${cardById(id).name} » aide en cas de ${c.name.toLowerCase()}. ${c.description} +15 jetons.`)
    } else {
      const good = c.answers.map((a) => `« ${cardById(a).name} »`).join(' ou ')
      say(`Pas cette fois. ${c.description} Ici, ${good} aurait aidé.`)
    }
  }

  const probas = useMemo(() => {
    const scored = scoreCards(readSignals(), prefs).filter((s) => !active.includes(s.card.id))
    return probabilities(scored).sort((a, b) => b.p - a.p)
    // Recalculé à chaque donne et à chaque changement de préférences.
  }, [prefs, active, hand])

  const openTable = (withDeal: boolean) => {
    setOpen(true)
    setNudge(null)
    if (withDeal) deal()
  }

  const close = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  // La salle occupe tout l'écran : le focus y reste, et les flèches ne pilotent plus l'embarcation du musée.
  const onTableKey = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (e.key.startsWith('Arrow')) e.nativeEvent.stopPropagation()
    if (e.key !== 'Tab') return
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === titleRef.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const stack = Math.min(14, Math.max(1, Math.ceil(jetons / 8)))

  const ui = (
    <div className="cgi-root">
      {/* Bandeau de la roulette de l'empathie, hors du musée filtré pour rester lisible. */}
      {empathie && empathie !== 'spinning' && (
        <>
          {empathie.c.id === 'tunnel' && <div className="cgi-tunnel" aria-hidden="true" />}
          <div className="cgi-banner" role="status">
            <span className="cgi-etiquette cgi-signal">Roulette de l’empathie</span>
            <span>
              {empathie.c.name} — encore <strong className="cgi-num">{empathie.left}</strong> s dans sa peau
            </span>
            <button type="button" className="cgi-pill" onClick={stopEmpathie}>
              Arrêter
            </button>
          </div>
        </>
      )}

      <AnimatePresence>
        {nudge && !open && (
          <m.div
            className="cgi-nudge"
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
          >
            <p className="cgi-etiquette cgi-signal">obscura ›</p>
            <p className="cgi-nudge-text">
              J’ai une carte pour vous : <em>{cardById(nudge).name}</em> {cardById(nudge).symbol}
            </p>
            <div className="cgi-row">
              <button type="button" className="cgi-pill cgi-pill--signal" onClick={() => openTable(true)}>
                Voir la main
              </button>
              <button type="button" className="cgi-pill" onClick={() => setNudge(null)}>
                Plus tard
              </button>
            </div>
          </m.div>
        )}
      </AnimatePresence>

      <button
        ref={triggerRef}
        type="button"
        className={`cgi-trigger${nudge ? ' cgi-trigger--nudge' : ''}`}
        aria-expanded={open}
        aria-controls="cgi-table"
        aria-label={`La Maison s’adapte — ${jetons} jetons`}
        onClick={() => (open ? close() : openTable(hand.length === 0))}
      >
        <span className="cgi-chip" aria-hidden="true">
          <span>{jetons}</span>
        </span>
        <span className="cgi-etiquette" aria-hidden="true">
          La Maison s’adapte
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <m.section
            id="cgi-table"
            className="cgi-table"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cgi-title"
            data-lenis-prevent
            onKeyDown={onTableKey}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {/* La salle en 3D, derrière l'interface ; en qualité basse, seul le fond peint reste. */}
            {tier !== 'low' && (
              <div className="cgi-3d-wrap" aria-hidden="true">
                <Suspense fallback={null}>
                  <Salle3D jetons={jetons} spinning={empathie === 'spinning'} paused={paused} tier={tier} />
                </Suspense>
              </div>
            )}

            {/* L'interface apparaît pendant que la caméra finit de plonger vers la table. */}
            <m.div
              className="cgi-shell"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: tier === 'low' || paused ? 0 : 1.3, duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <header className="cgi-hud">
                <p className="cgi-etiquette">
                  <span className="cgi-live" aria-hidden="true" /> Table 07 · Salle des jeux 2046
                </p>
                <p className="cgi-etiquette cgi-muted cgi-hud-mid">IA locale · rien ne quitte votre navigateur · aucun argent réel</p>
                <button type="button" className="cgi-pill" aria-label="Fermer la salle des jeux" onClick={close}>
                  Fermer ✕
                </button>
              </header>

              <div className="cgi-marquee">
                <p className="cgi-etiquette cgi-muted">Défi CGI · All in sur l’expérience utilisateur</p>
                <h2 id="cgi-title" ref={titleRef} tabIndex={-1} className="cgi-title">
                  La Maison <em>s’adapte</em>
                </h2>
                <p className="cgi-lead">
                  Au casino, la Maison gagne toujours. Ici, elle s’adapte : gardez les cartes qui vous aident, elles changent tout le
                  musée.
                </p>
              </div>

              <div className="cgi-layout">
                <div className="cgi-main">
                  <div className="cgi-dealer">
                    <m.div
                      key={message}
                      className="cgi-orb"
                      aria-hidden="true"
                      initial={{ scale: 0.82 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 260, damping: 12 }}
                    >
                      <span className="cgi-orb-ring" />
                      <span className="cgi-orb-ring cgi-orb-ring--2" />
                      <span className="cgi-orb-core" />
                    </m.div>
                    <div className="cgi-obscura">
                      <p className="cgi-etiquette cgi-signal">obscura › croupière</p>
                      <p className="cgi-obscura-text" aria-live="polite">
                        {message}
                      </p>
                    </div>
                  </div>

                  {empathie === 'spinning' && (
                    <div className="cgi-wheel-wrap" aria-hidden="true">
                      <div className="cgi-wheel" style={{ '--n': CONTRAINTES.length } as CSSProperties}>
                        {CONTRAINTES.map((c, i) => (
                          <span key={c.id} style={{ '--i': i } as CSSProperties}>
                            {c.name}
                          </span>
                        ))}
                      </div>
                      <span className="cgi-wheel-pin" />
                    </div>
                  )}

                  {question && (
                    <fieldset className="cgi-question">
                      <legend>
                        Vous étiez dans la peau d’un visiteur atteint de <em>{question.name.toLowerCase()}</em>. Quelle carte l’aurait
                        aidé ?
                      </legend>
                      <div className="cgi-row">
                        {CARDS.map((c) => (
                          <button key={c.id} type="button" className="cgi-pill" onClick={() => answer(question, c.id)}>
                            {c.symbol} {c.name}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  )}

                  <div className="cgi-felt">
                    <p className="cgi-felt-motto" aria-hidden="true">
                      La Maison s’adapte toujours · ♦ ♠ ♣ ♥ ★
                    </p>
                    <h3 className="cgi-sr">Votre main</h3>
                    {hand.length === 0 ? (
                      <p className="cgi-empty">Aucune carte sur le tapis. Demandez une donne à Obscura.</p>
                    ) : (
                      <ul className="cgi-hand">
                        {hand.map((d, i) => {
                          const card = cardById(d.id)
                          const shown = revealed.includes(d.id)
                          return (
                            <m.li
                              key={d.id}
                              className="cgi-slot"
                              initial={{ opacity: 0, y: -120, x: (1 - i) * 60, rotate: (i - 1) * 25 }}
                              animate={{ opacity: 1, y: 0, x: 0, rotate: 0 }}
                              transition={{ delay: i * 0.14, type: 'spring', stiffness: 200, damping: 20 }}
                            >
                              <div className="cgi-tilt" onPointerMove={tilt} onPointerLeave={untilt}>
                                <div className={`cgi-flip${shown ? ' is-shown' : ''}`}>
                                  <button
                                    type="button"
                                    className="cgi-back"
                                    onClick={() => reveal(d.id)}
                                    aria-label={`Retourner la carte ${i + 1}`}
                                    tabIndex={shown ? -1 : 0}
                                    aria-hidden={shown}
                                  >
                                    <span className="cgi-back-suit" aria-hidden="true">
                                      ◆
                                    </span>
                                    <span className="cgi-back-year" aria-hidden="true">
                                      2046
                                    </span>
                                    <span className="cgi-etiquette" aria-hidden="true">
                                      Retourner
                                    </span>
                                  </button>
                                  <article className={`cgi-card cgi-card--${card.family}`} aria-hidden={!shown}>
                                    <p className="cgi-etiquette cgi-card-meta">
                                      <span>{numero(card.id)}</span>
                                      <span>
                                        {FAMILIES[card.family].label} {FAMILIES[card.family].suit}
                                      </span>
                                    </p>
                                    <p className="cgi-card-symbol" aria-hidden="true">
                                      {card.symbol}
                                    </p>
                                    <h4 className="cgi-card-name">{card.name}</h4>
                                    <p className="cgi-card-effect">{card.effect}</p>
                                    {d.reason && <p className="cgi-etiquette cgi-card-why">◉ Choisie pour vous</p>}
                                    <div className="cgi-card-actions">
                                      <button type="button" className="cgi-keep" tabIndex={shown ? 0 : -1} onClick={() => keep(d.id)}>
                                        Garder
                                      </button>
                                      <button type="button" className="cgi-fold" tabIndex={shown ? 0 : -1} onClick={() => fold(d.id)}>
                                        Se coucher
                                      </button>
                                    </div>
                                  </article>
                                </div>
                              </div>
                            </m.li>
                          )
                        })}
                      </ul>
                    )}

                    <div className="cgi-row cgi-actions">
                      <button type="button" className="cgi-pill cgi-pill--signal cgi-pill--big" onClick={deal}>
                        ♠ Nouvelle donne
                      </button>
                      <button type="button" className="cgi-pill cgi-pill--big" onClick={spinEmpathie} disabled={empathie !== null}>
                        ◎ Roulette de l’empathie
                      </button>
                    </div>
                  </div>
                </div>

                <aside className="cgi-side" aria-label="Votre partie">
                  <section className="cgi-panel cgi-bank">
                    <div className="cgi-stack" aria-hidden="true">
                      {Array.from({ length: stack }, (_, i) => (
                        <span key={i} style={{ '--i': i } as CSSProperties} />
                      ))}
                    </div>
                    <div>
                      <h3 className="cgi-etiquette cgi-muted">Vos jetons</h3>
                      <m.p
                        key={jetons}
                        className="cgi-bank-num"
                        initial={{ y: -14, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                      >
                        {jetons}
                      </m.p>
                      <p className="cgi-etiquette cgi-muted">sans valeur marchande</p>
                    </div>
                  </section>

                  <section className="cgi-panel">
                    <div className="cgi-section">
                      <h3 className="cgi-etiquette">Cartes en jeu</h3>
                      <AnimatePresence mode="wait">
                        {combo && (
                          <m.p
                            key={combo.name}
                            className="cgi-tampon"
                            initial={{ opacity: 0, scale: 1.8, rotate: -14 }}
                            animate={{ opacity: 1, scale: 1, rotate: -3 }}
                            exit={{ opacity: 0 }}
                            transition={{ type: 'spring', stiffness: 320, damping: 14 }}
                          >
                            {combo.name}
                          </m.p>
                        )}
                      </AnimatePresence>
                    </div>
                    {active.length === 0 ? (
                      <p className="cgi-muted cgi-small">Les cartes gardées s’appliquent tout de suite à tout le musée.</p>
                    ) : (
                      <ul className="cgi-active">
                        {active.map((id) => {
                          const c = cardById(id)
                          return (
                            <li key={id}>
                              <span className="cgi-active-symbol" aria-hidden="true">
                                {c.symbol}
                              </span>
                              <span className="cgi-active-name">
                                {c.name}
                                <span className="cgi-etiquette cgi-muted">
                                  {numero(id)} · {FAMILIES[c.family].label}
                                </span>
                              </span>
                              <button type="button" className="cgi-pill cgi-pill--small" aria-label={`Retirer ${c.name}`} onClick={() => drop(id)}>
                                Retirer
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                    {active.includes('audioguide') && !audioguideAvailable() && (
                      <p className="cgi-muted cgi-small">Votre navigateur ne propose pas de synthèse vocale : l’audioguide restera muet.</p>
                    )}
                  </section>

                  <details className="cgi-panel cgi-details">
                    <summary className="cgi-etiquette">Comment Obscura choisit (la Maison ne triche pas)</summary>
                    <p>
                      Elle observe la façon de visiter (clics manqués, zoom, clavier, lecture, vitesse, réglages de l’appareil), jamais le
                      contenu, et rien ne quitte votre navigateur. Chaque carte reçoit un score, converti en probabilités. Garder une carte
                      lui apprend ce qui vous aide ; se coucher, ce qui ne vous sert pas.
                    </p>
                    <ul className="cgi-probas">
                      {probas.map(({ id, p }) => (
                        <li key={id}>
                          <span>{cardById(id).name}</span>
                          <span className="cgi-bar" style={{ '--p': `${Math.round(p * 100)}%` } as CSSProperties} />
                          <span className="cgi-num">{Math.round(p * 100)} %</span>
                        </li>
                      ))}
                    </ul>
                  </details>

                  <footer className="cgi-foot">
                    <label className="cgi-etiquette">
                      <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> Bruitages
                    </label>
                    <button type="button" className="cgi-etiquette cgi-link" onClick={reset}>
                      Nouvelle partie
                    </button>
                    <p className="cgi-muted cgi-small">Aucun argent réel : les jetons récompensent la découverte, jamais l’accès.</p>
                  </footer>
                </aside>
              </div>
            </m.div>
          </m.section>
        )}
      </AnimatePresence>
    </div>
  )

  // Portail hors de #root : les filtres de la roulette et les cartes visuelles ne touchent pas la table elle-même.
  return createPortal(
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{ui}</MotionConfig>
    </LazyMotion>,
    document.body,
  )
}
