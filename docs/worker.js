// Keep model loading and WASM inference off the main thread.
let pipeline, encoder, generator
const vectors=new Map()
function progress(event){
  if(event.status==='progress' && event.file.endsWith('.onnx')){
    const percent=Number.isFinite(event.progress)?' · '+Math.floor(event.progress)+'%':''
    postMessage({progress:'Loading '+(encoder?'Qwen':'MiniLM')+' in this browser'+percent})
  }
}
self.onmessage=async({data:{task,data}})=>{
  try{
    if(!pipeline){
      const hf=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js')
      hf.env.allowLocalModels=false
      hf.env.backends.onnx.wasm.numThreads=1
      pipeline=hf.pipeline
    }
    const options={dtype:'q8',device:'wasm',progress_callback:progress}
    if(task==='embed'){
      encoder??=await pipeline('feature-extraction','Xenova/all-MiniLM-L6-v2',options)
      const result=[]
      for(const t of data.texts){
        if(!vectors.has(t)){
          const out=await encoder(t,{pooling:'mean',normalize:true})
          if(vectors.size>=384) vectors.delete(vectors.keys().next().value)
          vectors.set(t,Array.from(out.data))
        }
        result.push(vectors.get(t))
      }
      postMessage({result})
    }else{
      generator??=await pipeline('text-generation','onnx-community/Qwen2.5-0.5B-Instruct',options)
      postMessage({progress:'Writing an answer with Qwen…'})
      const messages=[{role:'system',content:data.system},{role:'user',content:data.user}]
      const output=await generator(messages,{max_new_tokens:100,do_sample:false})
      const answer=output[0].generated_text
      postMessage({result:{text:Array.isArray(answer)?answer.at(-1).content:answer}})
    }
  }catch(error){postMessage({error:error.message})}
}