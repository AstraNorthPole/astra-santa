import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

// Keep the existing North Pole Post seal as the single source of artwork.
const dir = new URL('../public/', import.meta.url)
const seal = await readFile(new URL('star.svg', dir))
const png = (size, opaque = false) => {
  const mark = sharp(seal, { density: 1152 }).resize(size, size)
  if (opaque) mark.flatten({ background: '#9f1f28' })
  return mark.png({ compressionLevel: 9 }).toBuffer()
}

// ICO directory followed by a PNG at each native Windows icon size.
const sizes = [16, 32, 48]
const entries = await Promise.all(sizes.map(size => png(size)))
const header = Buffer.alloc(6 + entries.length * 16)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(entries.length, 4)
let offset = header.length
for (const [i, data] of entries.entries()) {
  const pos = 6 + i * 16
  header[pos] = header[pos + 1] = sizes[i]
  header.writeUInt16LE(1, pos + 4)
  header.writeUInt16LE(32, pos + 6)
  header.writeUInt32LE(data.length, pos + 8)
  header.writeUInt32LE(offset, pos + 12)
  offset += data.length
}
await writeFile(new URL('favicon.ico', dir), Buffer.concat([header, ...entries]))
await writeFile(new URL('favicon.png', dir), await png(96))
await writeFile(new URL('apple-touch-icon.png', dir), await png(180, true))
for (const size of [192, 512]) {
  await writeFile(new URL(`icon-${size}.png`, dir), await png(size))
}
