import {request} from 'node:http'
import {lstatSync} from 'node:fs'
import {isAbsolute,normalize} from 'node:path'

const prefix='/v1/space-designer'

const validPath=socketPath=>typeof socketPath==='string'&&isAbsolute(socketPath)&&normalize(socketPath)===socketPath
export function codexChatStatus(socketPath){
  if(!validPath(socketPath))return null
  const exchange=privateConnector(socketPath,1024)
  const compare=privateConnector(socketPath,4096)
  return {
    async ready(signal){
      const status=await exchange('/capabilities',null,signal)
      return status.version===1&&status.private===true&&status.codexChat===true&&status.active===true&&status.catalogAdvice===true
    },
    advise:(data,signal)=>compare('/advice',data,signal)
  }
}

export function privateConnector(socketPath,maxBytes=3500000){
  if(!validPath(socketPath))throw Error('Use an absolute managed socket path')
  return async function exchange(path,body,signal){
    const stat=lstatSync(socketPath)
    if(!stat.isSocket()||stat.mode&0o007)throw Error('Private connector socket required')
    const data=body?Buffer.from(JSON.stringify(body)):null
    return new Promise((resolve,reject)=>{
      const req=request({
        socketPath,path:prefix+path,method:data?'PUT':'GET',agent:false,
        signal:signal??AbortSignal.timeout(data?5500:2500),
        headers:data?{'Content-Type':'application/json','Content-Length':data.length}:{}
      },res=>{
        if(res.statusCode!==200||res.headers['content-type']?.split(';')[0]!=='application/json'){
          res.destroy()
          return reject(Error('Service unavailable'))
        }
        let size=0
        const parts=[]
        res.on('data',part=>{
          size+=part.length
          if(size>maxBytes)res.destroy(Error('Unexpected response size'))
          else parts.push(part)
        })
        res.on('error',reject)
        res.on('end',()=>{
          try{resolve(JSON.parse(Buffer.concat(parts).toString('utf8')))}
          catch{reject(Error('Invalid response'))}
        })
      })
      req.on('error',reject)
      req.end(data)
    })
  }
}
