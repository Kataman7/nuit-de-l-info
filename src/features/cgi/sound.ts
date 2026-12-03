// Bruitages de casino synthétisés (Web Audio) : aucun fichier son à charger, aucune licence à gérer.

let ctx: AudioContext | null = null
let muted = false

export function setMuted(value: boolean) {
  muted = value
}

function tone(freq: number, start: number, duration: number, type: OscillatorType = 'triangle', gain = 0.08) {
  if (!ctx) return
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = type
  osc.frequency.value = freq
  amp.gain.setValueAtTime(gain, ctx.currentTime + start)
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration)
  osc.connect(amp).connect(ctx.destination)
  osc.start(ctx.currentTime + start)
  osc.stop(ctx.currentTime + start + duration)
}

export type Sound = 'card' | 'chip' | 'combo' | 'spin' | 'fold'

export function play(sound: Sound) {
  if (muted) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    return
  }
  switch (sound) {
    case 'card':
      tone(900, 0, 0.05, 'square', 0.03)
      break
    case 'chip':
      tone(1800, 0, 0.06)
      tone(2400, 0.05, 0.08)
      break
    case 'fold':
      tone(300, 0, 0.12, 'sine')
      break
    case 'spin':
      for (let i = 0; i < 12; i++) tone(700 + i * 40, i * 0.09, 0.04, 'square', 0.02)
      break
    case 'combo':
      ;[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.25))
      break
  }
}
