const interrupted=error=>error instanceof TypeError&&!error.status

export async function readAtStart(request,path){
  try{return await request(path)}
  catch(error){
    if(!interrupted(error))throw error
    return request(path,undefined,false,AbortSignal.timeout(8000))
  }
}

export async function openProfile(request,direct=false){
  async function current(){
    try{return await readAtStart(request,'/api/me')}
    catch(error){
      if(error.status!==401)throw error
      return null
    }
  }
  const existing=await current()
  if(existing||!direct)return existing
  try{await request('/api/enter',{})}
  catch(error){
    if(!interrupted(error))throw error
    const admitted=await current()
    if(!admitted)throw error
    return admitted
  }
  return current()
}
