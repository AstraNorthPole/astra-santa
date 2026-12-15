import { translator, type Lang } from './lang.ts'
import { openDB, type DBSchema } from 'idb'
import { mailYear, type Mail, type NewMail } from './types.ts'

interface MailDB extends DBSchema {
  letters: { key: string; value: Mail }
  years: { key: number; value: string }
  meta: { key: 'counter'; value: number }
}

export type Snapshot = { letters: Mail[]; awards: Map<number, string>; temporary: boolean }
export const emptyInbox: Snapshot = { letters: [], awards: new Map(), temporary: false }

// A storage-blocked browser may throw as soon as indexedDB is looked up.
// Handle that synchronous failure as well as a rejected open request.
const db = Promise.resolve().then(() => openDB<MailDB>('astra-santa-mail-v1', 1, {
  upgrade(d) {
    d.createObjectStore('letters', { keyPath: 'id' })
    d.createObjectStore('years')
    d.createObjectStore('meta')
  },
})).catch(() => null)

const memory = new Map<string, Mail>()
const awards = new Map<number, string>()
let next = 1

export async function readAll(): Promise<Snapshot> {
  const d = await db
  const sort = (items: Mail[]) => items.sort((a,b) => b.date - a.date)
  if (!d) return { letters: sort([...memory.values()]), awards: new Map(awards), temporary: true }
  const tx = d.transaction(['letters', 'years'])
  const store = tx.objectStore('years')
  const [items, keys, ids] = await Promise.all([
    tx.objectStore('letters').getAll(), store.getAllKeys(), store.getAll(),
  ])
  return { letters: sort(items), awards: new Map(keys.map((year, i) => [year, ids[i]])), temporary: false }
}

export async function post(item: NewMail): Promise<Mail> {
  const d = await db
  const number = (n: number) => String(n).padStart(6, '0')
  if (!d) {
    const mail = { ...item, serial: number(++next) }
    memory.set(mail.id, mail)
    return mail
  }
  const tx = d.transaction(['letters', 'meta'], 'readwrite')
  const meta = tx.objectStore('meta')
  const n = (await meta.get('counter') ?? 1) + 1
  const mail = { ...item, serial: number(n) }
  await Promise.all([meta.put(n, 'counter'), tx.objectStore('letters').add(mail), tx.done])
  return mail
}

export async function openMail(id: string, lang: Lang) {
  const d = await db
  const tx = d?.transaction('letters', 'readwrite')
  const mail = tx ? await tx.store.get(id) : memory.get(id)
  if (!mail) throw Error(translator(lang)('missing'))
  mail.opened ??= Date.now()
  if (tx) await Promise.all([tx.store.put(mail), tx.done])
  else memory.set(id, mail)
  return mail
}

export async function award(mail: Mail) {
  const t = translator(mail.language)
  if (!mail.opened || mail.source === 'first') throw Error(t('missing'))
  const year = mailYear(mail)
  const d = await db
  const tx = d?.transaction(['years', 'letters'], 'readwrite')
  const years = tx?.objectStore('years')
  const existing = years ? await years.get(year) : awards.get(year)
  if (existing) throw Error(t('chosen', year))
  if (years && tx) {
    if (!(await tx.objectStore('letters').getKey(mail.id))) throw Error(t('missing'))
    await Promise.all([years.add(mail.id, year), tx.done])
  } else awards.set(year, mail.id)
}

export async function removeMail(mail: Mail) {
  const year = mailYear(mail)
  const d = await db
  if (d) {
    const tx = d.transaction(['letters', 'years'], 'readwrite')
    const years = tx.objectStore('years')
    if (await years.get(year) === mail.id) await years.delete(year)
    await Promise.all([tx.objectStore('letters').delete(mail.id), tx.done])
  } else {
    if (awards.get(year) === mail.id) awards.delete(year)
    memory.delete(mail.id)
  }
}
