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
import { decodeTicket, encodeTicket, ticketLink } from './ticket'
import { useQuality } from '../../lib/quality'
import './cgi.css'

// La scène 3D (three + R3F, déjà utilisés par le musée) n'est chargée qu'à l'ouverture de la salle.
const Salle3D = lazy(() => import('./Salle3D'))

// « La Maison s'adapte toujours » — défi CGI, Nuit de l'Info 2026.
// Obscura, l'IA qui a projeté le visiteur en 2046, tient ici la table : elle lui distribue
// des cartes d'accessibilité adaptées à sa façon de visiter le musée.

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']
// Curseur maison seulement avec une vraie souris : au doigt ou au stylet, rien ne change.
const SOURIS_FINE = window.matchMedia('(pointer: fine)').matches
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
  const [panel, setPanel] = useState<'why' | 'ticket' | null>(null)
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [fete, setFete] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const nudged = useRef<Set<CardId>>(new Set())

  const { jetons, hand, revealed, active, message, combo, prefs } = useMaison()
  const tier = useQuality((s) => s.tier)
  const paused = useQuality((s) => s.paused)
  const { deal, reveal, keep, fold, drop, addJetons, say, redeem, reset } = useMaison.getState()

  // Un lien ?ticket=2046-XX-X règle le musée dès l'arrivée, sur n'importe quel appareil.
  useEffect(() => {
    const url = new URL(window.location.href)
    const t = url.searchParams.get('ticket')
    if (!t) return
    const ids = decodeTicket(t)
    url.searchParams.delete('ticket')
    window.history.replaceState(window.history.state, '', url)
    if (ids) {
      redeem(ids)
      setNudge(null)
    }
  }, [redeem])

  // Chaque nouvelle combinaison fait pleuvoir des jetons sur la table 3D.
  const lastCombo = useRef(combo?.name)
  useEffect(() => {
    if (combo?.name && combo.name !== lastCombo.current) setFete(Date.now())
    lastCombo.current = combo?.name
  }, [combo?.name])

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      window.setTimeout(() => setCopied(null), 1800)
    } catch {
      setCopied('Copie impossible : recopiez le code à la main.')
    }
  }

  const cashIn = () => {
    const ids = decodeTicket(code)
    if (!ids) {
      say('Ce ticket n’est pas valide. Vérifiez le code : il ressemble à 2046-1F-7.')
      return
    }
    redeem(ids)
    setCode('')
    setPanel(null)
  }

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
        if (panel) {
          setPanel(null)
        } else {
          setOpen(false)
          triggerRef.current?.focus()
        }
      }
      k = e.key === KONAMI[k] ? k + 1 : e.key === KONAMI[0] ? 1 : 0
      if (k === KONAMI.length) {
        k = 0
        document.documentElement.classList.add('cgi-jackpot')
        window.setTimeout(() => document.documentElement.classList.remove('cgi-jackpot'), 2600)
        addJetons(77, 'Jackpot 2046 ! Vous connaissez les codes de la Maison : 77 jetons pour vous.')
        setFete(Date.now())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, panel, addJetons])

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


  const ui = (
    <div className={`cgi-root${open && SOURIS_FINE ? ' cgi-souris' : ''}`}>
      {open && SOURIS_FINE && <Souris />}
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
                  <Salle3D jetons={jetons} spinning={empathie === 'spinning'} paused={paused} tier={tier} fete={fete} />
                </Suspense>
              </div>
            )}

            {/* Une seule page, sans défilement : fronton, Obscura, la main sur le tapis 3D, le rail de la table. */}
            <m.div
              className="cgi-shell"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: tier === 'low' || paused ? 0 : 1.1, duration: 0.5 }}
            >
              <header className="cgi-hud">
                <div className="cgi-plaque">
                  <p className="cgi-etiquette">Table 07 · Salon 2046</p>
                  <h2 id="cgi-title" ref={titleRef} tabIndex={-1} className="cgi-title">
                    La Maison <em>s’adapte</em>
                  </h2>
                </div>
                <p className="cgi-bank" aria-label={`${jetons} jetons, sans valeur marchande`}>
                  <span className="cgi-bank-pile" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <m.span key={jetons} className="cgi-bank-num" initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                    {jetons}
                  </m.span>
                  <span className="cgi-etiquette cgi-muted" aria-hidden="true">
                    jetons
                  </span>
                </p>
                <button type="button" className="cgi-close" aria-label="Fermer la salle des jeux" onClick={close}>
                  ✕
                </button>
              </header>

              <div className="cgi-dealer">
                <m.span
                  key={message}
                  className="cgi-orb"
                  aria-hidden="true"
                  initial={{ scale: 0.6 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 12 }}
                />
                <p className="cgi-obscura-text" aria-live="polite">
                  <span className="cgi-etiquette cgi-obscura-name">Obscura, croupière</span>
                  <span className="cgi-quote">{message}</span>
                </p>
              </div>

              <div className={`cgi-stage${panel ? ' has-panel' : ''}`}>
                <div className="cgi-stage-main">
                {empathie === 'spinning' ? (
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
                ) : question ? (
                  <fieldset className="cgi-question">
                    <legend>
                      Vous étiez dans la peau d’un visiteur atteint de <em>{question.name.toLowerCase()}</em>. Quelle carte l’aurait aidé ?
                    </legend>
                    <div className="cgi-row">
                      {CARDS.map((c) => (
                        <button key={c.id} type="button" className="cgi-pill" onClick={() => answer(question, c.id)}>
                          {c.symbol} {c.name}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                ) : hand.length === 0 ? (
                  <button type="button" className="cgi-pill cgi-pill--signal cgi-pill--big" onClick={deal}>
                    ♠ Distribuer
                  </button>
                ) : (
                  <ul className="cgi-hand" aria-label="Votre main">
                    {hand.map((d, i) => {
                      const card = cardById(d.id)
                      const suit = FAMILIES[card.family].suit
                      const shown = revealed.includes(d.id)
                      return (
                        <m.li
                          key={d.id}
                          className="cgi-slot"
                          initial={{ opacity: 0, y: -160, rotate: (i - 1) * 30 }}
                          animate={{ opacity: 1, y: 0, rotate: (i - (hand.length - 1) / 2) * 3 }}
                          transition={{ delay: i * 0.14, type: 'spring', stiffness: 190, damping: 19 }}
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
                                <span className="cgi-back-medal" aria-hidden="true">
                                  <span className="cgi-back-suit">◆</span>
                                  <span className="cgi-back-year">2046</span>
                                </span>
                                <span className="cgi-etiquette cgi-back-hint" aria-hidden="true">
                                  Retourner
                                </span>
                              </button>
                              <article className={`cgi-card cgi-card--${card.family}`} aria-hidden={!shown}>
                                <span className="cgi-corner" aria-hidden="true">
                                  {numero(card.id).replace('N° ', '')}
                                  <br />
                                  {suit}
                                </span>
                                <span className="cgi-corner cgi-corner--bas" aria-hidden="true">
                                  {numero(card.id).replace('N° ', '')}
                                  <br />
                                  {suit}
                                </span>
                                <span className="cgi-watermark" aria-hidden="true">
                                  {suit}
                                </span>
                                <p className="cgi-etiquette cgi-card-family">{FAMILIES[card.family].label}</p>
                                <p className="cgi-card-symbol" aria-hidden="true">
                                  {card.symbol}
                                </p>
                                <h3 className="cgi-card-name">{card.name}</h3>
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
                </div>
                <AnimatePresence>
                  {panel && (
                    <m.aside
                      key="side"
                      className="cgi-side"
                      aria-label={panel === 'ticket' ? 'Ticket de sortie' : 'Comment Obscura choisit'}
                      initial={{ opacity: 0, x: 40 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 40 }}
                      transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
                    >
                      <div className="cgi-side-head">
                        <p className="cgi-etiquette">{panel === 'ticket' ? 'Ticket de sortie' : 'Comment Obscura choisit'}</p>
                        <button type="button" className="cgi-close cgi-close--small" aria-label="Fermer ce panneau" onClick={() => setPanel(null)}>
                          ✕
                        </button>
                      </div>
                    <AnimatePresence>
                      {panel === 'ticket' && (
                        <m.div
                          id="cgi-ticket"
                          key="ticket"
                          className="cgi-pop cgi-pop--ticket"
                          initial={{ opacity: 0, y: 40, clipPath: 'inset(100% 0 0 0)' }}
                          animate={{ opacity: 1, y: 0, clipPath: 'inset(0% 0 0 0)' }}
                          exit={{ opacity: 0, y: 20 }}
                          transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }}
                        >
                          <div className="cgi-ticket">
                            <p className="cgi-ticket-head">
                              La Maison s’adapte
                              <br />
                              <strong>Ticket de sortie</strong>
                            </p>
                            <Barcode value={encodeTicket(active)} />
                            <p className="cgi-ticket-code">{encodeTicket(active)}</p>
                            <ul className="cgi-ticket-lines">
                              {active.length === 0 ? (
                                <li>Aucune carte en jeu</li>
                              ) : (
                                active.map((id) => (
                                  <li key={id}>
                                    <span>{cardById(id).name}</span>
                                    <span>{FAMILIES[cardById(id).family].suit}</span>
                                  </li>
                                ))
                              )}
                            </ul>
                            <p className="cgi-ticket-foot">Valable sur tout appareil · sans valeur marchande</p>
                          </div>
                          <div className="cgi-row cgi-ticket-actions">
                            <button type="button" className="cgi-pill cgi-pill--signal" onClick={() => copy(ticketLink(active), 'Lien copié !')}>
                              Copier le lien
                            </button>
                            <button type="button" className="cgi-pill" onClick={() => copy(encodeTicket(active), 'Code copié !')}>
                              Copier le code
                            </button>
                          </div>
                          <p className="cgi-small cgi-muted" role="status">
                            {copied ?? 'Ouvrez ce lien sur votre téléphone : le musée s’y règle tout seul.'}
                          </p>
                          <form
                            className="cgi-cashin"
                            onSubmit={(e) => {
                              e.preventDefault()
                              cashIn()
                            }}
                          >
                            <label htmlFor="cgi-code" className="cgi-etiquette">
                              Vous avez un ticket ?
                            </label>
                            <div className="cgi-row">
                              <input
                                id="cgi-code"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                placeholder="2046-1F-7"
                                autoComplete="off"
                                spellCheck={false}
                              />
                              <button type="submit" className="cgi-pill">
                                Encaisser
                              </button>
                            </div>
                          </form>
                        </m.div>
                      )}

                      {panel === 'why' && (
                        <m.div
                          id="cgi-why"
                          key="why"
                          className="cgi-pop"
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 16 }}
                        >
                          <p>
                            Obscura observe la façon de visiter (clics manqués, zoom, clavier, lecture, vitesse, réglages de l’appareil), jamais
                            le contenu, et rien ne quitte votre navigateur. Chaque carte reçoit un score, converti en probabilités. Garder une
                            carte lui apprend ce qui vous aide ; se coucher, ce qui ne vous sert pas.
                          </p>
                          <ul className="cgi-probas">
                            {probas.map(({ id, p }) => (
                              <li key={id}>
                                <span>{cardById(id).name}</span>
                                <span className="cgi-bar-p" style={{ '--p': `${Math.round(p * 100)}%` } as CSSProperties} />
                                <span className="cgi-num">{Math.round(p * 100)} %</span>
                              </li>
                            ))}
                          </ul>
                          {active.includes('audioguide') && !audioguideAvailable() && (
                            <p>Votre navigateur ne propose pas de synthèse vocale : l’audioguide restera muet.</p>
                          )}
                          <p className="cgi-row cgi-why-foot">
                            <span className="cgi-muted">Aucun argent réel : les jetons récompensent la découverte, jamais l’accès.</span>
                            <button type="button" className="cgi-link" onClick={reset}>
                              Nouvelle partie
                            </button>
                          </p>
                        </m.div>
                      )}
                    </AnimatePresence>
                    </m.aside>
                  )}
                </AnimatePresence>
              </div>

              <footer className="cgi-rail">
                <div className="cgi-row">
                  <button type="button" className="cgi-pill cgi-pill--signal" onClick={deal}>
                    ♠ Nouvelle donne
                  </button>
                  <button type="button" className="cgi-pill" onClick={spinEmpathie} disabled={empathie !== null}>
                    ◎ Roulette
                  </button>
                </div>

                <div className="cgi-enjeu" aria-label="Cartes en jeu">
                  {combo && (
                    <m.span
                      key={combo.name}
                      className="cgi-tampon"
                      initial={{ opacity: 0, scale: 1.8, rotate: -14 }}
                      animate={{ opacity: 1, scale: 1, rotate: -3 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 14 }}
                    >
                      {combo.name}
                    </m.span>
                  )}
                  {active.length === 0 ? (
                    <span className="cgi-muted cgi-small">Gardez une carte : elle s’applique à tout le musée.</span>
                  ) : (
                    active.map((id) => {
                      const c = cardById(id)
                      return (
                        <button key={id} type="button" className="cgi-tag" aria-label={`Retirer ${c.name}`} onClick={() => drop(id)}>
                          <span className="cgi-tag-chip" aria-hidden="true">
                            {c.symbol}
                          </span>
                          {c.name}
                          <span className="cgi-tag-x" aria-hidden="true">
                            ✕
                          </span>
                        </button>
                      )
                    })
                  )}
                </div>

                <div className="cgi-row cgi-rail-end">
                  <button type="button" className="cgi-pill cgi-pill--icon" aria-pressed={sound} aria-label="Bruitages" onClick={() => setSound((s) => !s)}>
                    {sound ? '🔊' : '🔇'}
                  </button>
                  <button
                    type="button"
                    className="cgi-pill"
                    aria-expanded={panel === 'ticket'}
                    aria-controls="cgi-ticket"
                    onClick={() => setPanel((p) => (p === 'ticket' ? null : 'ticket'))}
                  >
                    🎟 Ticket
                  </button>
                  <button
                    type="button"
                    className="cgi-pill"
                    aria-expanded={panel === 'why'}
                    aria-controls="cgi-why"
                    onClick={() => setPanel((p) => (p === 'why' ? null : 'why'))}
                  >
                    Pourquoi ?
                  </button>
                </div>

              </footer>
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

// Code-barres du ticket, dessiné à partir du code lui-même.
function Barcode({ value }: { value: string }) {
  const bars = [...value].flatMap((ch) => {
    const n = ch.charCodeAt(0)
    return [1 + (n % 3), 1 + ((n >> 2) % 2), 1 + ((n >> 3) % 3), 1 + ((n >> 1) % 2)]
  })
  return (
    <span className="cgi-barcode" aria-hidden="true">
      {[2, 1, ...bars, 1, 2].map((w, i) => (
        <span key={i} style={{ width: w * 2, opacity: i % 2 ? 0 : 1 }} />
      ))}
    </span>
  )
}

// Le curseur du salon : un anneau doré qui suit la souris en douceur et un point exact au centre.
// Il grossit sur ce qui se clique, se resserre au clic et devient une barre dans un champ de texte.
const CLIQUABLE = 'button, a, input, label, summary, select, textarea, [role="button"]'

function Souris() {
  const point = useRef<HTMLDivElement>(null)
  const anneau = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let x = -100
    let y = -100
    let ax = x
    let ay = y
    let frame = 0
    const classes = (nom: string, actif: boolean) => {
      point.current?.classList.toggle(nom, actif)
      anneau.current?.classList.toggle(nom, actif)
    }
    const bouge = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (!anneau.current?.classList.contains('is-on')) {
        ax = e.clientX
        ay = e.clientY
      }
      x = e.clientX
      y = e.clientY
      classes('is-on', true)
      const cible = e.target instanceof Element ? e.target.closest<HTMLElement>(CLIQUABLE) : null
      const actif = !!cible && !(cible as HTMLButtonElement).disabled
      classes('is-hover', actif && cible?.tagName !== 'INPUT')
      classes('is-text', cible?.tagName === 'INPUT')
    }
    const appuie = () => classes('is-down', true)
    const relache = () => classes('is-down', false)
    const sort = () => classes('is-on', false)
    const boucle = () => {
      ax += (x - ax) * (reduit ? 1 : 0.24)
      ay += (y - ay) * (reduit ? 1 : 0.24)
      if (point.current) point.current.style.transform = `translate3d(${x}px, ${y}px, 0)`
      if (anneau.current) anneau.current.style.transform = `translate3d(${ax}px, ${ay}px, 0)`
      frame = requestAnimationFrame(boucle)
    }
    frame = requestAnimationFrame(boucle)
    window.addEventListener('pointermove', bouge, { passive: true })
    window.addEventListener('pointerdown', appuie, { passive: true })
    window.addEventListener('pointerup', relache, { passive: true })
    document.documentElement.addEventListener('pointerleave', sort)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', bouge)
      window.removeEventListener('pointerdown', appuie)
      window.removeEventListener('pointerup', relache)
      document.documentElement.removeEventListener('pointerleave', sort)
    }
  }, [])

  return (
    <>
      <div ref={anneau} className="cgi-souris-anneau" aria-hidden="true">
        <span />
      </div>
      <div ref={point} className="cgi-souris-point" aria-hidden="true">
        <span />
      </div>
    </>
  )
}
