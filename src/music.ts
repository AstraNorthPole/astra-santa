import { useEffect, useRef, useState } from 'react'

// Original music-box waltz. Durations in half-beats, pitches relative to A4.
const tune = [
  [3,2],[7,1],[10,1],[12,2], [14,3],[10,1],[7,2],
  [5,2],[8,1],[12,1],[10,2], [7,4],[2,2],
  [3,2],[7,1],[10,1],[12,2], [15,3],[14,1],[10,2],
  [8,2],[7,1],[5,1],[2,2], [3,6],
  [12,3],[10,1],[8,2], [7,2],[3,2],[0,2],
  [2,2],[5,1],[8,1],[14,2], [10,4],[7,2],
  [5,2],[8,2],[12,2], [10,3],[7,1],[3,2],
  [2,2],[5,1],[2,1],[-2,2], [3,6],
]
const chords = [-21,-14,-16,-17,-21,-18,-16,-21,-13,-18,-16,-14,-13,-21,-14,-21]

function chime(ctx: AudioContext, output: GainNode, pitch: number, start: number, volume: number) {
  const hz = 440 * 2 ** (pitch / 12)
  for (const [partial, amount, duration] of [[1, 1, 2.1], [2.001, .22, 1.3], [3.01, .08, .58]]) {
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.frequency.value = hz * partial
    env.gain.setValueAtTime(.0001, start)
    env.gain.exponentialRampToValueAtTime(volume * amount, start + .015)
    env.gain.exponentialRampToValueAtTime(.0001, start + duration)
    osc.connect(env).connect(output)
    osc.start(start)
    osc.stop(start + duration + .03)
  }
}

function player() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = .41
  master.connect(ctx.destination)
  const unit = .34
  let start = ctx.currentTime + .05
  function schedule() {
    if (start - ctx.currentTime > 1 || ctx.state === 'closed') return
    start = Math.max(ctx.currentTime + .02, start)
    chords.forEach((chord, i) => {
      chime(ctx, master, chord, start + i * unit * 6, .09)
      chime(ctx, master, chord + 7, start + (i * 6 + 2) * unit, .045)
      chime(ctx, master, chord + 12, start + (i * 6 + 4) * unit, .036)
    })
    tune.forEach(([pitch, beats]) => {
      chime(ctx, master, pitch, start, .09)
      start += beats * unit
    })
  }
  schedule()
  const timer = setInterval(schedule, 600)
  return {
    play: () => ctx.resume(),
    stop: () => {
      clearInterval(timer)
      master.gain.setTargetAtTime(0, ctx.currentTime, .045)
      setTimeout(() => void ctx.close(), 220)
    },
  }
}

export function useMusic() {
  const audio = useRef<ReturnType<typeof player> | null>(null)
  const [active, set] = useState(false)
  const [unavailable, fail] = useState(false)
  useEffect(() => () => { audio.current?.stop() }, [])
  async function toggle() {
    if (audio.current) {
      audio.current.stop()
      audio.current = null
      set(false)
    } else {
      try {
        audio.current = player()
        await audio.current.play()
        set(!!audio.current)
      } catch {
        audio.current?.stop()
        audio.current = null
        fail(true)
        setTimeout(() => fail(false), 2600)
      }
    }
  }
  return { active, toggle, unavailable }
}
