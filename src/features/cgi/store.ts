import { create } from 'zustand'
import type { CardId } from './cards'
import { announce, deal, evaluateHand, learn, type Combo, type Dealt, type Prefs } from './croupier'
import { applyCards } from './effects'
import { readSignals } from './signals'
import { play } from './sound'

// Les jetons récompensent la découverte ; ils ne débloquent jamais une adaptation :
// l'accessibilité reste gratuite et immédiate, quel que soit le solde.

const KEY = 'cgi-maison-v1'

type Saved = { active: CardId[]; prefs: Prefs; jetons: number; seen: CardId[]; combosWon: string[] }

function load(): Saved | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Saved) : null
  } catch {
    return null
  }
}

function save(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* navigation privée : on continue sans mémoire */
  }
}

type State = Saved & {
  hand: Dealt[]
  revealed: CardId[]
  message: string
  combo: Combo
  deal: () => void
  reveal: (id: CardId) => void
  keep: (id: CardId) => void
  fold: (id: CardId) => void
  drop: (id: CardId) => void
  addJetons: (n: number, why: string) => void
  say: (message: string) => void
  redeem: (ids: CardId[]) => void
  reset: () => void
}

const saved = load()
const initial: Saved = saved ?? { active: [], prefs: {}, jetons: 20, seen: [], combosWon: [] }

export const useMaison = create<State>((set, get) => {
  const persist = () => {
    const { active, prefs, jetons, seen, combosWon } = get()
    save({ active, prefs, jetons, seen, combosWon })
  }

  const updateCombo = () => {
    const combo = evaluateHand(get().active)
    const previous = get().combo
    set({ combo })
    if (combo && combo.name !== previous?.name && !get().combosWon.includes(combo.name)) {
      play('combo')
      set({ combosWon: [...get().combosWon, combo.name], jetons: get().jetons + combo.bonus })
      get().say(`${combo.name} ! ${combo.description} +${combo.bonus} jetons.`)
    }
  }

  return {
    ...initial,
    hand: [],
    revealed: [],
    combo: evaluateHand(initial.active),
    message: 'Bienvenue à la table de la Maison. Ici, c’est le musée qui s’adapte à vous, pas l’inverse.',

    deal: () => {
      const signals = readSignals()
      const hand = deal(signals, get().prefs, get().active)
      play('spin')
      set({ hand, revealed: [], message: announce(hand, signals) })
    },

    reveal: (id) => {
      if (get().revealed.includes(id)) return
      play('card')
      set({ revealed: [...get().revealed, id] })
    },

    keep: (id) => {
      const { active, prefs, seen, hand } = get()
      if (active.includes(id)) return
      const firstTime = !seen.includes(id)
      set({
        active: [...active, id],
        prefs: learn(prefs, id, 'keep'),
        hand: hand.filter((d) => d.id !== id),
        seen: firstTime ? [...seen, id] : seen,
        jetons: get().jetons + (firstTime ? 5 : 0),
      })
      play('chip')
      applyCards(get().active)
      updateCombo()
      persist()
    },

    fold: (id) => {
      play('fold')
      set({ prefs: learn(get().prefs, id, 'fold'), hand: get().hand.filter((d) => d.id !== id) })
      persist()
    },

    drop: (id) => {
      set({ active: get().active.filter((a) => a !== id), prefs: learn(get().prefs, id, 'drop') })
      applyCards(get().active)
      updateCombo()
      persist()
    },

    addJetons: (n, why) => {
      play('chip')
      set({ jetons: get().jetons + n })
      get().say(why)
      persist()
    },

    say: (message) => set({ message }),

    // Encaisser un ticket de sortie : on retrouve ses cartes, sur n'importe quel appareil.
    redeem: (ids) => {
      set({ active: ids, seen: [...new Set([...get().seen, ...ids])], hand: [], revealed: [] })
      play('chip')
      applyCards(ids)
      updateCombo()
      persist()
      get().say(
        ids.length
          ? `Ticket encaissé : ${ids.length} carte${ids.length > 1 ? 's' : ''} de retour en jeu. Le musée est réglé comme vous l’aimez.`
          : 'Ticket encaissé : aucune carte dessus, la table est vide.',
      )
    },

    reset: () => {
      set({ active: [], prefs: {}, jetons: 20, seen: [], combosWon: [], hand: [], revealed: [], combo: null })
      applyCards([])
      persist()
      get().say('La Maison remet les cartes dans le sabot. Nouvelle partie !')
    },
  }
})

// Les adaptations gardées s'appliquent dès l'arrivée sur le site.
applyCards(initial.active)
