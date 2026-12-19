import {createHash,randomUUID} from 'node:crypto'
import {openSync,closeSync,readFileSync,writeFileSync,fstatSync,constants,fsyncSync,renameSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import {validate} from './validate.mjs'
import {projectScene} from './scene.mjs'

const digest=data=>createHash('sha256').update(data).digest('hex')

function load(path) {
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try {
    const stat=fstatSync(fd)
    if (!stat.isFile() || stat.size>1024*1024) throw Error('Expected a regular project file of at most 1 MiB')
    const bytes=readFileSync(fd)
    let document
    try {document=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
    catch {throw Error('Invalid UTF-8 project JSON')}
    const value=validate(document)
    return {bytes,value,hash:digest(bytes)}
  } finally { closeSync(fd) }
}

function create(path,bytes) {
  const fd=openSync(path,'wx',0o600)
  try {
    writeFileSync(fd,bytes)
    fsyncSync(fd)
  } finally { closeSync(fd) }
}

function changes(a,b,path='') {
  if (Object.is(a,b)) return []
  if (typeof a==='object' && a && typeof b==='object' && b && Array.isArray(a)===Array.isArray(b)) {
    const names=new Set([...Object.keys(a),...Object.keys(b)])
    return [...names].flatMap(k=>changes(a[k],b[k],path+'/'+k))
  }
  return [{path,before:a??null,after:b??null}]
}

export function openProject({file,access='read'}={}) {
  if (!file || !['read','edit'].includes(access)) throw Error('Specify a project and read or edit access')
  const target=resolve(file)
  return Object.freeze({
    read:()=>load(target).value,
    scene:draft=>projectScene(load(target).value,draft),
    importFrom(input) {
      if (access!=='edit') throw Error('Explicit edit access required')
      const next=load(input)
      create(target,next.bytes)
      return {created:true,hash:next.hash}
    },
    exportTo(output) {
      const current=load(target)
      create(output,current.bytes)
      return {hash:current.hash}
    },
    preview(input) {
      const current=load(target),next=load(input)
      return {expected:current.hash,proposed:next.hash,changes:changes(current.value,next.value)}
    },
    apply({input,backup,expected,proposed}) {
      if (access!=='edit') throw Error('Explicit edit access required')
      const lock=target+'.lock',temp=target+'.'+randomUUID()+'.tmp'
      create(lock,String(process.pid))
      let staged=false
      try {
        const current=load(target),next=load(input)
        if (current.hash!==expected || next.hash!==proposed) throw Error('Stale or missing preview')
        if (!backup) throw Error('A new backup path is required')
        if (next.hash===current.hash) return {changed:false,hash:current.hash}
        create(backup,current.bytes)
        create(temp,next.bytes)
        staged=true
        if (load(target).hash!==current.hash) throw Error('Project changed during apply')
        renameSync(temp,target)
        staged=false
        return {changed:true,hash:next.hash}
      } finally {
        if (staged) unlinkSync(temp)
        unlinkSync(lock)
      }
    }
  })
}
