import {expand, indexDocs, prompt, rank, supported} from './rag.js'
import {quickAnswer} from './assistant.js'
import {monthsIn} from './energy.js'
import {yearsIn} from './evidence.js'

export const modes = {local:'Local Qwen', browser:'Browser Qwen', extract:'Source excerpts'}
export async function detect(){
  if(!['127.0.0.1','localhost'].includes(location.hostname)) return false
  try {
    const res=await fetch('/api/status',{signal:AbortSignal.timeout(2200)})
    return res.ok && (await res.json()).local===true
  } catch {return false}
}
let worker
export function stopWorker(){
  worker?.terminate()
  worker=null
}
async function browserRun(task,data,progress,signal){
  if(!worker) worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
  return new Promise((resolve,reject)=>{
    const stop=()=>{stopWorker();reject(new DOMException('Cancelled','AbortError'))}
    signal.addEventListener('abort',stop,{once:true})
    worker.onmessage=({data})=>{
      if(data.progress) return progress(data.progress)
      signal.removeEventListener('abort',stop)
      if(data.error) {stopWorker();reject(new Error(data.error))}
      else resolve(data.result)
    }
    worker.onerror=()=>{signal.removeEventListener('abort',stop);stopWorker();reject(new Error('Could not start model'))}
    worker.postMessage({task,data})
  })
}
export async function ask({question, previous, docs, mode, progress, signal}){
  const start=performance.now()
  const duration=()=>Math.round(performance.now()-start)
  const quick=quickAnswer(question,previous,docs)
  if(quick)return {...quick,query:question,elapsed:duration()}
  const query=expand(question,previous)
  const chunks=indexDocs(docs)
  const call=async(task,data)=>{
    if(mode==='browser') return browserRun(task,data,progress,signal)
    const r=await fetch('/api/'+task,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal})
    if(!r.ok) throw Error('Model unavailable')
    return r.json()
  }
  let vectors=null, warning=''
  if(mode!=='extract'){
    progress('Embedding your question and documents…')
    try{vectors=await call('embed',{texts:[query,...chunks.map(c=>c.input)]})}
    catch(e){if(signal.aborted) throw e;warning='MiniLM was unavailable. Used keyword search instead.'}
  }
  const sources=rank(chunks,query,vectors).map(({name,title,doc,text,lexical,cosine,score})=>({name,title,doc,text,lexical,cosine,score}))
  const trace={query,sources,warning,count:chunks.length,search:duration(),hybrid:!!vectors}
  if(!sources.length){
    const dates=monthsIn(question).map(m=>m[0].toUpperCase()+m.slice(1))
    const scope=docs.length===1?docs[0].name:'the '+docs.length+' selected documents'
    const period=dates.length?' for '+[dates.join(' and '),...yearsIn(question)].join(' '):''
    const tip=dates.length?'Select or add a record that covers the requested period.':
      docs.some(d=>d.user)?'Try a phrase from your document or check which sources are selected.':'Try a question below or add a file that covers this topic.'
    return {...trace,kind:'empty',text:'I couldn’t find enough evidence'+period+' in '+scope+'. '+tip,elapsed:duration()}
  }
  if(mode!=='extract' && vectors){
    progress('Writing an answer with Qwen…')
    try{
      const {text}=await call('generate',prompt(query,sources))
      if(supported(text,sources,question)) return {...trace,kind:'ai',text,elapsed:duration()}
      warning='The generated answer failed an evidence check. Showing the original text.'
    }catch(e){
      if(signal.aborted) throw e
      warning='Qwen was unavailable. Showing the original text.'
    }
  }
  const text=monthsIn(question).length>1&&sources.length>1
    ? sources.map((s,i)=>'['+(i+1)+'] '+s.text).join('\n\n')
    : sources[0].text
  return {...trace,kind:'extract',text,warning,elapsed:duration()}
}
