import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ask} from '../docs/engine.js'
import {library} from '../docs/library.js'
import {chunkText,indexDocs,rank,supported} from '../docs/rag.js'
import {meterDoc} from '../docs/energy.js'

const upload=text=>[{id:'personal',name:'readings.txt',user:true,sections:chunkText(text)}]
const query=(question,docs=library,previous)=>ask({question,docs,mode:'extract',previous})
const feb='February electricity consumption was 1,500 kWh.'
const mar='March electricity consumption was 1,800 kWh.'
const question="What was March's electricity consumption?"

test('monthly lookup understands possessives, month abbreviations and curly apostrophes',async()=>{
  for(const spelling of ['March',"March's",'March’s','Mar.',"Mar's"]){
    const a=await query('What was '+spelling+' electricity consumption?')
    assert.equal(a.kind,'meter',spelling)
    assert.deepEqual(a.rows,[{month:'March',value:21800}])
    assert.deepEqual(a.sources.map(s=>s.title),['March meter readings'])
  }
  assert.deepEqual((await query('What was February’s electricity consumption?')).rows,[{month:'February',value:19600}])
  assert.deepEqual((await query("What was March's electricity bill?")).rows,[{month:'March',value:142400}])
  assert.deepEqual((await query("Compare March's consumption with February’s.")).rows.map(r=>r.month),['February','March'])
  assert.equal((await query("What was December's electricity consumption?")).kind,'empty')
  assert.equal((await query('May I see the March bill?')).rows.length,1)
  assert.match((await query('What may cause the overnight power spike?')).text,/override/)
})

test('a February-only file cannot answer a March question, even with high embedding similarity',async()=>{
  const docs=upload(feb)
  const result=await query(question,docs)
  assert.equal(result.kind,'empty')
  assert.match(result.text,/for March/)
  assert.deepEqual(rank(indexDocs(docs),question,[[1,0],[1,0]]),[])
  assert.equal((await query(question,library.filter(d=>d.id!=='meters'))).kind,'empty')
})

test('retrieval matches the requested month with the correct upload and switches months on follow-up',async()=>{
  const docs=upload(feb+'\n\n'+mar)
  for(const q of [question,'What was Mar. electricity consumption?', 'What about March?']){
    const a=await query(q,docs,'What was February electricity consumption?')
    assert.equal(a.kind,'extract',q)
    assert.deepEqual(a.sources.map(s=>s.text),[mar])
  }
  assert.equal((await query('What was February consumption?',docs,question)).text,feb)
  assert.equal((await query('Compare March and April consumption',docs)).kind,'empty')
  const terse=upload('February, 1,500 kWh.\n\nMarch, 1,800 kWh.')
  assert.equal((await query(question,terse)).text,'March, 1,800 kWh.')
})

test('comparisons need evidence and an answer for both requested months',async()=>{
  const comparison='Compare February and March consumption'
  const a=await query(comparison,upload(feb+'\n\n'+mar))
  assert.equal(a.kind,'extract')
  assert.match(a.text,/1,500 kWh/)
  assert.match(a.text,/1,800 kWh/)
  assert.equal(a.sources.length,2)
  assert.equal(supported(mar,a.sources,comparison),false)
  assert.equal(supported('February consumption was 1,800 kWh and March consumption was 1,500 kWh.',a.sources,comparison),false)
  assert.equal(supported('February consumption was 1,500 kWh and March consumption was 1,800 kWh.',a.sources,comparison),true)
})

test('a named year must be present in the record for the requested month',async()=>{
  const q='What was the electricity consumption in March 2026?'
  assert.equal((await query(q)).kind,'empty')
  const old='March 2025 electricity consumption was 1,500 kWh.'
  const current='March 2026 electricity consumption was 1,800 kWh.'
  assert.equal((await query(q,upload(old))).kind,'empty')
  assert.equal((await query(q,upload(old+'\n\n'+current))).text,current)
  assert.equal((await query(q,upload(old+' February 2026 electricity consumption was 1,800 kWh.'))).kind,'empty')
  assert.equal((await query(question,upload('March consumption was 2026 kWh.'))).kind,'extract')
})

test('a matching month and the wrong metric are insufficient for month-specific consumption',async()=>{
  const mixed=upload(feb+' March solar generation was 1,800 kWh.')
  assert.equal((await query(question,mixed)).kind,'empty')
  assert.match((await query('What was March solar generation?',mixed)).text,/1,800 kWh/)
})

test('the engine skips generation for the wrong month and rejects an invented answer after retrieval',async t=>{
  const generated=[]
  t.mock.method(globalThis,'fetch',async(path,request)=>{
    const payload=JSON.parse(request.body)
    if(path==='/api/embed')return Response.json(payload.texts.map(()=>[1,0]))
    generated.push(payload.user)
    return Response.json({text:'March consumption was 2,500 kWh.'})
  })
  const run=docs=>ask({docs,question,mode:'local',signal:new AbortController().signal,progress:()=>{}})
  assert.equal((await run(upload(feb))).kind,'empty')
  assert.equal(generated.length,0)
  const a=await run(upload(feb+'\n\n'+mar))
  assert.equal(generated.length,1)
  assert.match(generated[0],/1,800/)
  assert.doesNotMatch(generated[0],/1,500/)
  assert.equal(a.kind,'extract')
  assert.equal(a.text,mar)
  assert.match(a.warning,/evidence check/)
})

test('check the value, date and unit together, including when both months are in the context',()=>{
  for(const sources of [[{text:mar},{text:feb}],[{text:feb+' '+mar}]]){
    assert.ok(supported('March consumption was 1,800 kWh.',sources,question))
    for(const bad of ['March consumption was 1,500 kWh.','March consumption was 1,800 kW.','March consumption was 2,500 kWh.','March consumption was -1,800 kWh.','February consumption was 1,500 kWh.','Consumption was 1,500 kWh.']){
      assert.equal(supported(bad,sources,question),false,bad)
    }
  }
  const records=indexDocs([meterDoc]).slice(1,3)
  assert.equal(supported('March consumption was 4,000 kWh.',records,question),false)
  assert.equal(supported('March consumption was 21,800 kWh.',records,question),true)
  assert.equal(supported('March consumption was 19,600 kWh.',records),false)
})
