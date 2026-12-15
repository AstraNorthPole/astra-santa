import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// Publish only the Vite output. Use Git's tree builder so that the user's
// index and working tree stay untouched, even if the network request fails.
const git = (args, input) => execFileSync('git',args,{ input, encoding:'utf8', maxBuffer: 16 * 1024 * 1024 }).trim()
function tree(path) {
  const items = readdirSync(path,{withFileTypes:true}).map(file => {
    const child = join(path,file.name)
    if (file.isDirectory()) return '040000 tree ' + tree(child) + '\t' + file.name
    if (!file.isFile() || file.name.startsWith('.')) throw Error('Unexpected build file: ' + child)
    const blob = git(['hash-object','-w','--stdin'], readFileSync(child))
    return '100644 blob ' + blob + '\t' + file.name
  })
  if (path === 'dist') {
    const empty = git(['hash-object','-w','--stdin'], '')
    items.push('100644 blob ' + empty + '\t.nojekyll')
  }
  return git(['mktree','-z'],items.join('\0') + '\0')
}

// Source and Pages live in different repositories. Never guess a destination.
const remote = 'pages'
if (!git(['remote']).split(/\s+/).includes(remote)) {
  throw Error('Missing "pages" remote. See Publishing in README.md before deploying.')
}
const branch = 'refs/heads/gh-pages'
const id = git(['rev-parse','--short','HEAD'])
const root = tree('dist')
const parent = git(['ls-remote','--heads',remote,branch]).split(/\s/)[0]
if (parent) {
  git(['fetch','--quiet',remote,branch])
  if (git(['rev-parse',parent+'^{tree}']) === root) {
    console.log('The published tree is already current.')
    process.exit(0)
  }
}
const commit = git(['commit-tree',root,...(parent ? ['-p',parent] : []),'-m','Publish Astra’s Christmas Gift from '+id])
git(['push',remote,commit+':'+branch])
console.log('Published branch at ' + commit)
