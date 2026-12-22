import {createHash} from 'node:crypto'
import {readFileSync,existsSync,openSync,fstatSync,closeSync,constants} from 'node:fs'
import {join} from 'node:path'
import {initialize,openStore} from './store.mjs'
import {validate} from './validate.mjs'

export function openVisitors(path,plan,deskPlay){
  if(!existsSync(path))initialize(path,{visitors:true})
  return openStore(path,plan,{visitors:true,deskPlay})
}

export function loadVisitors(directory,digest,deskPlay){
  if(!digest)return
  if(!/^[a-f0-9]{64}$/.test(digest))throw Error('Invalid visitor plan pin')
  const path=join(directory,'visitor-'+digest+'.json')
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try{
    const file=fstatSync(fd)
    if(!file.isFile()||file.size>1048576||file.mode&0o077||file.nlink!==1)throw Error('Expected a private visitor file')
    const data=readFileSync(fd)
    if(createHash('sha256').update(data).digest('hex')!==digest)throw Error('Visitor plan changed')
    return openVisitors(join(directory,'visitors.sqlite'),validate(JSON.parse(data)),deskPlay)
  }finally{closeSync(fd)}
}
