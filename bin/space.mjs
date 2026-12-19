#!/usr/bin/env node
import {parseArgs} from 'node:util'
import {openProject} from '../src/agent.mjs'
import {inspect,initial} from '../src/plan.mjs'

const ops={
  scene:['project'],
  read:['project'],import:['project','input','access'],validate:['project'],export:['project','output'],preview:['project','input'],
  apply:['project','input','access','backup','expected','proposed'],
  init:['state','origin'],rotate:['state','origin','role'],
  serve:['project','state','origin','port'],demo:['port']
}
async function run() {
  const [op,...args]=process.argv.slice(2)
  if (!Object.hasOwn(ops,op)) throw Error('Choose a command · '+Object.keys(ops).join(', '))
  const options=Object.fromEntries(ops[op].map(name=>[name,{type:'string'}]))
  const {values}=parseArgs({args,options,strict:true,allowPositionals:false})
  for (const key of ops[op]) {
    if (key!=='port' && !values[key]) throw Error('Required --'+key)
  }
  if (['init','rotate','serve','demo'].includes(op)) {
    const {runtime}=await import('../src/runtime.mjs')
    return runtime(op,values)
  }
  const api=openProject({file:values.project,access:values.access})
  switch (op) {
    case 'read':return api.read()
    case 'scene':return api.scene()
    case 'import':return api.importFrom(values.input)
    case 'validate':{
      const plan=api.read()
      return {valid:true,version:plan.version,warnings:inspect(plan,initial(plan))}
    }
    case 'export':return api.exportTo(values.output)
    case 'preview':return api.preview(values.input)
    case 'apply':return api.apply(values)
  }
}
run().then(output=>{
  if (output!==undefined) console.log(JSON.stringify(output,null,2))
}).catch(error=>{
  console.error(error.message)
  process.exitCode=1
})
