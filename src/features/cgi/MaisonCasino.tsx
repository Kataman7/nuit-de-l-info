import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, domAnimation, LazyMotion, m, MotionConfig } from 'motion/react'
import { CARDS, FAMILIES, cardById, type CardId } from './cards'
import { probabilities, scoreCards, shouldNudge } from './croupier'
import { CONTRAINTES, DUREE, type Contrainte } from './empathie'
import { audioguideAvailable } from './effects'
import { onSignals, readSignals, startSignals } from './signals'
import { play, setMuted } from './sound'
import { useMaison } from './store'
import './cgi.css'

// « La Maison s'adapte toujours » — défi CGI, Nuit de l'Info 2026.
// Un croupier IA distribue au visiteur des cartes d'accessibilité adaptées à sa façon de visiter le musée.

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']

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
  const { deal, reveal, keep, fold, drop, addJetons, say, reset } = useMaison.getState()

  // Capteurs + suggestion spontanée du Croupier quand une carte devient vraiment pertinente.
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
        addJetons(77, 'Jackpot 2046 ! Le Croupier vous offre 77 jetons. Vous connaissez les codes de la Maison…')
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
    }, 1200)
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

  const ui = (
    <div className="cgi-root">
      {/* Bandeau de la roulette de l'empathie, hors du musée filtré pour rester lisible. */}
      {empathie && empathie !== 'spinning' && (
        <>
          {empathie.c.id === 'tunnel' && <div className="cgi-tunnel" aria-hidden="true" />}
          <div className="cgi-banner" role="status">
            <span>
              {empathie.c.slot} <strong>{empathie.c.name}</strong> — visitez le musée ainsi encore {empathie.left} s
            </span>
            <button type="button" onClick={stopEmpathie}>
              Arrêter
            </button>
          </div>
        </>
      )}

      {nudge && !open && (
        <div className="cgi-nudge" role="status">
          <span>
            🎩 Le Croupier a une carte pour vous : {cardById(nudge).symbol} {cardById(nudge).name}
          </span>
          <button type="button" onClick={() => openTable(true)}>
            Voir la main
          </button>
          <button type="button" aria-label="Ignorer la suggestion" onClick={() => setNudge(null)}>
            ✕
          </button>
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        className={`cgi-trigger${nudge ? ' cgi-trigger--nudge' : ''}`}
        aria-expanded={open}
        aria-controls="cgi-table"
        onClick={() => (open ? setOpen(false) : openTable(hand.length === 0))}
      >
        <span className="cgi-chip" aria-hidden="true">
          {jetons}
        </span>
        <span>La Maison s’adapte</span>
      </button>

      <AnimatePresence>
        {open && (
          <m.section
            id="cgi-table"
            className="cgi-table"
            role="dialog"
            aria-labelledby="cgi-title"
            // Les flèches servent à se déplacer dans la table, pas à faire avancer l'embarcation du musée.
            onKeyDown={(e) => {
              if (e.key.startsWith('Arrow')) e.nativeEvent.stopPropagation()
            }}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          >
            <header className="cgi-head">
              <h2 id="cgi-title" ref={titleRef} tabIndex={-1}>
                La table de la Maison
              </h2>
              <button type="button" className="cgi-close" aria-label="Fermer la table" onClick={() => setOpen(false)}>
                ✕
              </button>
            </header>

            <div className="cgi-croupier">
              <span className="cgi-avatar" aria-hidden="true">
                🎩
              </span>
              <p aria-live="polite">{message}</p>
            </div>

            {question && (
              <fieldset className="cgi-question">
                <legend>
                  Vous étiez dans la peau d’un visiteur atteint de {question.name.toLowerCase()}. Quelle carte l’aurait aidé ?
                </legend>
                <div className="cgi-row">
                  {CARDS.map((c) => (
                    <button key={c.id} type="button" onClick={() => answer(question, c.id)}>
                      {c.symbol} {c.name}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            <h3>Votre main</h3>
            {hand.length === 0 ? (
              <p className="cgi-muted">Aucune carte sur le tapis. Demandez une donne au Croupier.</p>
            ) : (
              <ul className="cgi-hand">
                {hand.map((d, i) => {
                  const card = cardById(d.id)
                  const shown = revealed.includes(d.id)
                  return (
                    <m.li
                      key={d.id}
                      initial={{ opacity: 0, y: -30, rotate: -8 }}
                      animate={{ opacity: 1, y: 0, rotate: 0 }}
                      transition={{ delay: i * 0.12, type: 'spring', stiffness: 260, damping: 22 }}
                    >
                      {shown ? (
                        <div className={`cgi-card cgi-card--${card.family}`}>
                          <span className="cgi-suit" aria-hidden="true">
                            {FAMILIES[card.family].suit}
                          </span>
                          <span className="cgi-symbol" aria-hidden="true">
                            {card.symbol}
                          </span>
                          <strong>{card.name}</strong>
                          <span className="cgi-family">{FAMILIES[card.family].label}</span>
                          <p>{card.effect}</p>
                          <div className="cgi-row">
                            <button type="button" className="cgi-keep" onClick={() => keep(d.id)}>
                              Garder
                            </button>
                            <button type="button" onClick={() => fold(d.id)}>
                              Se coucher
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="cgi-card cgi-card--back"
                          onClick={() => reveal(d.id)}
                          aria-label={`Retourner la carte ${i + 1}`}
                        >
                          <span aria-hidden="true">🂠</span>
                        </button>
                      )}
                    </m.li>
                  )
                })}
              </ul>
            )}

            <div className="cgi-row">
              <button type="button" className="cgi-primary" onClick={deal}>
                Nouvelle donne
              </button>
              <button type="button" onClick={spinEmpathie} disabled={empathie !== null}>
                🎡 Roulette de l’empathie
              </button>
            </div>

            <h3>Cartes en jeu {combo && <span className="cgi-combo">· {combo.name}</span>}</h3>
            {active.length === 0 ? (
              <p className="cgi-muted">Les cartes gardées s’appliquent tout de suite à tout le musée.</p>
            ) : (
              <ul className="cgi-active">
                {active.map((id) => {
                  const c = cardById(id)
                  return (
                    <li key={id}>
                      <span>
                        {FAMILIES[c.family].suit} {c.symbol} {c.name}
                      </span>
                      <button type="button" aria-label={`Retirer ${c.name}`} onClick={() => drop(id)}>
                        Retirer
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            {active.includes('audioguide') && !audioguideAvailable() && (
              <p className="cgi-muted">Votre navigateur ne propose pas de synthèse vocale : l’audioguide restera muet.</p>
            )}

            <details className="cgi-details">
              <summary>Comment le Croupier choisit-il ? (la Maison ne triche pas)</summary>
              <p>
                Il observe la façon de visiter (clics manqués, zoom, clavier, lecture, vitesse de défilement, réglages de
                l’appareil), jamais le contenu, et rien ne quitte votre navigateur. Chaque carte reçoit un score, converti en
                probabilités. Garder une carte lui apprend ce qui vous aide ; se coucher, ce qui ne vous sert pas.
              </p>
              <ul className="cgi-probas">
                {probas.map(({ id, p }) => (
                  <li key={id}>
                    <span>
                      {cardById(id).symbol} {cardById(id).name}
                    </span>
                    <span className="cgi-bar" style={{ '--p': `${Math.round(p * 100)}%` } as CSSProperties} />
                    <span>{Math.round(p * 100)} %</span>
                  </li>
                ))}
              </ul>
            </details>

            <footer className="cgi-foot">
              <label>
                <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> Bruitages
              </label>
              <span>Aucun argent réel : les jetons récompensent la découverte, jamais l’accès.</span>
              <button type="button" className="cgi-link" onClick={reset}>
                Nouvelle partie
              </button>
            </footer>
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
