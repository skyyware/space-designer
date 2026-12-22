const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)

export async function saveDesign(request,member,input,active){
  const write=()=>request('/api/save',input,true)
  try{
    return await write()
  }catch(error){
    if(!(error instanceof TypeError)||error.status||input.action!=='save'||input.live||
      !member.session||!member.projectTag||member.revision!==input.revision||!active())throw error
    const seen=await request('/api/me',undefined,false,AbortSignal.timeout(8000))
    if(!active()||seen.session!==member.session||seen.role!==member.role||seen.projectTag!==member.projectTag)
      throw Error('Dein Zugang oder die Planung hat sich geändert.')
    if(seen.revision===input.revision+1&&same(seen.state,input.state))return seen
    if(seen.revision!==input.revision||!same(seen.state,member.state))
      throw Error('Die gespeicherte Fassung hat sich geändert.')
    return write()
  }
}
