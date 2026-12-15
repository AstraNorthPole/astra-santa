import { useEffect, useRef, useState } from 'react'
import type { Note } from './wave.ts'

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

function chime(ctx: AudioContext, output: GainNode, pitch: number, start: number, volume: number, done?: () => void) {
  const hz = 440 * 2 ** (pitch / 12)
  for (const [partial, amount, duration] of [[1, 1, 2.1], [2.001, .22, 1.3], [3.01, .08, .58]]) {
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.frequency.value = hz * partial
    env.gain.setValueAtTime(.0001, start)
    env.gain.exponentialRampToValueAtTime(volume * amount, start + .015)
    env.gain.exponentialRampToValueAtTime(.0001, start + duration)
    osc.connect(env).connect(output)
    if (partial === 1 && done) osc.onended = done
    osc.start(start)
    osc.stop(start + duration + .03)
  }
}

// Two short phrases for the carved robins, each played with one turn of the key.
// The person holding the gift chooses how long to leave between the two.
const robins = [
  [[3,2],[7,1],[10,1],[12,3],[10,1],[7,2],[5,2],[2,1]],
  [[2,2],[5,1],[7,1],[10,3],[7,1],[5,2],[7,2],[3,1]],
]

type Solo = { bird: number; done: () => void }

export function score(bird?: number) {
  const notes: Note[] = []
  const solo = bird !== undefined
  const unit = solo ? .235 : .34
  if (!solo) chords.forEach((pitch, i) => {
    notes.push([pitch, i * 6 * unit, .09], [pitch + 7, (i * 6 + 2) * unit, .045], [pitch + 12, (i * 6 + 4) * unit, .036])
  })
  let duration = 0
  const melody = solo ? robins[bird] : tune
  melody.forEach(([pitch, beats], i) => {
    if (bird === 1 && i % 2 === 0) notes.push([pitch - 12, duration, .05])
    notes.push([pitch, duration, solo ? .14 : .09])
    duration += beats * unit
  })
  return { notes, duration: solo ? duration + 2 : duration, file: solo ? 'robin-' + bird + '.wav' : 'waltz.wav' }
}

function player(solo?: Solo) {
  const { notes, duration, file } = score(solo?.bird)
  if (typeof AudioContext === 'undefined') {
    const music = new Audio('./audio/' + file)
    music.loop = !solo
    music.onended = solo?.done ?? null
    return {
      play: () => music.play(),
      soften: (quiet: boolean) => { music.muted = quiet },
      stop: () => {
        music.onended = null
        music.pause()
      },
    }
  }
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = .41
  master.connect(ctx.destination)
  let start = ctx.currentTime + .05
  function schedule() {
    if (start - ctx.currentTime > 1 || ctx.state === 'closed') return
    start = Math.max(ctx.currentTime + .02, start)
    notes.forEach(([pitch, time, volume], i) => {
      chime(ctx, master, pitch, start + time, volume, i === notes.length - 1 ? solo?.done : undefined)
    })
    start += duration
  }
  schedule()
  const timer = solo ? undefined : setInterval(schedule, 600)
  return {
    play: () => ctx.resume(),
    soften: (quiet: boolean) => master.gain.setTargetAtTime(quiet ? 0 : .41, ctx.currentTime, .08),
    stop: () => {
      if (timer !== undefined) clearInterval(timer)
      master.gain.setTargetAtTime(0, ctx.currentTime, .045)
      setTimeout(() => void ctx.close(), 220)
    },
  }
}

export function useMusic(quiet: boolean) {
  const audio = useRef<ReturnType<typeof player> | null>(null)
  const [active, set] = useState(false)
  const [unavailable, fail] = useState(false)
  useEffect(() => { audio.current?.soften(quiet) }, [quiet])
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

export function useRobins(onPlaying: (playing: boolean) => void) {
  const audio = useRef<ReturnType<typeof player> | null>(null)
  const [bird, select] = useState(0)
  const [active, setActive] = useState(false)
  const [unavailable, fail] = useState(false)
  useEffect(() => () => {
    audio.current?.stop()
    audio.current = null
    onPlaying(false)
  }, [onPlaying])
  function stop() {
    audio.current?.stop()
    audio.current = null
    setActive(false)
    onPlaying(false)
  }
  async function wind() {
    if (audio.current) return stop()
    fail(false)
    try {
      const voice = player({ bird, done: () => {
        if (audio.current !== voice) return
        stop()
        select(1 - bird)
      } })
      audio.current = voice
      setActive(true)
      onPlaying(true)
      await voice.play()
    } catch {
      stop()
      fail(true)
    }
  }
  return { active, bird, wind, unavailable }
}
