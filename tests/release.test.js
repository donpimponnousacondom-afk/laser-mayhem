import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const {version}=JSON.parse(read('package.json'))
const html=read('index.html')
const tags=new Map([...html.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]+)"/g)].map(m=>[m[1],m[2]]))

test('The latest changelog entry, menu, docs, package and preview titles agree',()=>{
  const lock=JSON.parse(read('package-lock.json'))
  for(const actual of [lock.version,lock.packages[''].version,read('expansion.js').match(/const notes=\[\s*\['([\d.]+)'/)[1]]){
    assert.equal(actual,version)
  }
  for(const title of [read('README.md').split('\n')[0],html.match(/<button id="version".*<\/button>/)[0],tags.get('og:title'),tags.get('twitter:title')]){
    assert(title.includes('v'+version))
  }
})

test('Link previews are available before JavaScript runs and reference a bundled JPEG',()=>{
  assert.equal(tags.get('twitter:card'),'summary_large_image')
  assert(tags.get('og:description').length>0)
  const addr=new URL(tags.get('og:image'))
  assert.equal(addr.origin,'https://laser-mayhem.vercel.app')
  assert.equal(tags.get('twitter:image'),addr.href)
  assert.equal(tags.get('og:image:secure_url'),addr.href)
  assert.equal(tags.get('og:image:type'),'image/jpeg')
  const file=readFileSync(new URL('../public'+addr.pathname,import.meta.url))
  assert.equal(file.readUInt16BE(0),0xffd8)
  const frame=file.findIndex((v,i)=>i>0&&file[i-1]===255&&(v===192||v===194))
  assert(frame>0)
  assert.equal(file.readUInt16BE(frame+4),Number(tags.get('og:image:height')))
  assert.equal(file.readUInt16BE(frame+6),Number(tags.get('og:image:width')))
})
