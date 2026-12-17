import assert from 'node:assert/strict'
import { test } from 'node:test'
import { firstMail } from '../src/catalog.ts'
import { languageCodes, site, translator } from '../src/lang.ts'
import { cardNameLimit, publicCard, shareData, validCardName } from '../src/sharing.ts'
import type { Mail } from '../src/types.ts'

const gift: Mail = {
  ...firstMail('en'), source:'import', art:'ticket', id:'secret-id', serial:'849621',
  recipient:'secret-recipient', sender:'secret-sender', title:'secret-title', letter:'secret-letter',
  reason:'secret-reason', instructions:['secret-step'], budget:87654, spent:4321, currency:'JPY',
  photo:'data:image/jpeg;base64,cHJpdmF0ZQ==', wrapping:'data:image/jpeg;base64,d3JhcA==',
}

test('public card defaults exclude all private fields, including the title on a generated ticket', () => {
  for (const lang of languageCodes) {
    const safe = publicCard(gift,lang)
    assert.equal(safe.name, translator(lang)('cardSurprise'))
    assert.equal(safe.picture,'./art/parcel.webp')
    assert.equal(safe.budget,undefined)
    assert.doesNotMatch(JSON.stringify(safe), /secret-|849621|87[.,]?654|4[.,]?321|JPY|#gift=|data:image/)
    assert.equal(safe.caption.split('\n').at(-1),site+'?lang='+lang+'&invite=1')
    assert.deepEqual(safe,publicCard({...gift, photo:undefined}, lang))
    assert.deepEqual(safe,publicCard({...gift, photo:undefined, art:'../../elsewhere'}, lang))
    const custom = publicCard(gift,lang,{name:'  Two robins  '})
    assert.equal(custom.name,'Two robins')
    assert.ok(custom.caption.includes('Two robins'))
    assert.equal(custom.picture, safe.picture)
    assert.doesNotMatch(custom.caption,/secret-|849621|87[.,]?654|4[.,]?321|JPY|#gift=/)
  }
})

test('photo, name and budget are independent opt-ins and never expose the spend or explanation', () => {
  const withPhoto = publicCard(gift,'en',{showPhoto:true})
  assert.equal(withPhoto.picture,gift.photo)
  assert.equal(withPhoto.caption,publicCard(gift,'en').caption)
  assert.equal(publicCard({...gift, photo:'https://example.net/private'},'en',{showPhoto:true}).picture,'./art/parcel.webp')
  const budget = publicCard(gift,'en',{showBudget:true})
  assert.equal(budget.budget,'Virtual budget · 87,654 JPY')
  assert.ok(budget.caption.includes(budget.budget))
  assert.doesNotMatch(JSON.stringify(budget),/secret-|4,321|data:image/)
  const local = {...gift, source:'local' as const, art:'token-3', photo:undefined}
  const card = publicCard(local,'zh')
  assert.equal(card.name,'两只知更鸟的八音盒')
  assert.equal(card.picture,'./art/token-3.webp')
  assert.doesNotMatch(JSON.stringify(card),/secret-/)
})

test('a public name cannot carry an accidental gift link or pasted email address', () => {
  for (const name of ['https://example.com', '#gift=private', 'A\nB', 'k@example.org', 'x'.repeat(cardNameLimit + 1), 'A\u202eB']) {
    assert.equal(validCardName(name),false)
    assert.throws(()=>publicCard(gift,'en',{name}))
  }
})

test('OS sharing only receives the rendered file and public text, with a file-only fallback', () => {
  const card = publicCard(gift,'en')
  const file = new File(['PNG'],'astra-christmas-card.png',{type:'image/png'})
  const api = { share:async () => { throw Error('no automatic sharing') },canShare:()=>true }
  const data = shareData(card,file,api)!
  assert.deepEqual(data, {files:[file],text:card.caption,title:translator('en')('title')})
  assert.deepEqual(shareData(card,file,{...api,canShare:d=>!d?.text}),{files:[file]})
  assert.equal(shareData(card,file,{...api,canShare:()=>false}),undefined)
  assert.equal(shareData(card,file,{...api,canShare:()=>{throw Error()}}),undefined)
})
