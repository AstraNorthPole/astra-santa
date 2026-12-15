// A local PCM fallback for engines with HTML audio but no Web Audio API.
export type Note = [pitch: number, time: number, volume: number]
const rate = 22050

function makeTone(pitch: number) {
  const speed = 2 * Math.PI * 440 * 2 ** (pitch / 12) / rate
  const tone = new Float32Array(rate * 2)
  for (let i = 0; i < tone.length; i++) {
    const a = i * speed
    const t = i / rate
    const attack = Math.min(1, t / .015)
    tone[i] = attack * (
      Math.sin(a) * Math.exp(-3.6 * t) +
      .22 * Math.sin(2.001 * a) * Math.exp(-5 * t) +
      .08 * Math.sin(3.01 * a) * Math.exp(-9 * t)
    )
  }
  return tone
}

export function makeWave(notes: Note[], duration: number) {
  const mix = new Float32Array(Math.ceil(duration * rate))
  const tones = new Map<number, Float32Array>()
  for (const [pitch, time, volume] of notes) {
    const tone = tones.get(pitch) ?? makeTone(pitch)
    tones.set(pitch, tone)
    const start = Math.round(time * rate)
    const length = Math.min(tone.length, mix.length - start)
    for (let i = 0; i < length; i++) mix[start + i] += tone[i] * volume
  }
  const file = new DataView(new ArrayBuffer(44 + mix.length * 2))
  const tag = (pos: number, value: string) => {
    for (let i = 0; i < value.length; i++) file.setUint8(pos + i, value.charCodeAt(i))
  }
  tag(0, 'RIFF')
  file.setUint32(4, file.byteLength - 8, true)
  tag(8, 'WAVEfmt ')
  file.setUint32(16, 16, true)
  file.setUint16(20, 1, true) // linear PCM
  file.setUint16(22, 1, true) // mono
  file.setUint32(24, rate, true)
  file.setUint32(28, rate * 2, true)
  file.setUint16(32, 2, true)
  file.setUint16(34, 16, true)
  tag(36, 'data')
  file.setUint32(40, mix.length * 2, true)
  for (let i = 0; i < mix.length; i++) {
    const sample = Math.round(32767 * Math.max(-1, Math.min(1, mix[i] * .41)))
    file.setInt16(44 + 2 * i, sample, true)
  }
  return new Uint8Array(file.buffer)
}
